import json

import stripe
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel
from sqlmodel import select

from app.api.deps import (
    CurrentUser,
    SessionDep,
)
from app.constants.stripe_subscription_status import StripeSubscriptionStatus
from app.core.config import settings
from app.models.user import (
    User,
)


class CheckoutSessionRequest(BaseModel):
    subscription_type: str = "yearly"  # e.g. "yearly", "monthly", etc.


router = APIRouter(prefix="/subscription", tags=["Subscription"])

# Setup Stripe
stripe.api_key = settings.STRIPE_SECRET_KEY

STRIPE_WEBHOOK_SECRET = settings.STRIPE_WEBHOOK_SECRET


@router.post("/webhook")
async def stripe_webhook(request: Request, session: SessionDep):
    payload = await request.body()
    sig_header = request.headers.get("stripe-signature")

    if not sig_header:
        raise HTTPException(status_code=400, detail="Missing stripe-signature header")

    # Verify the signature to ensure it's actually from Stripe.
    try:
        event = stripe.Webhook.construct_event(
            payload=payload, sig_header=sig_header, secret=STRIPE_WEBHOOK_SECRET
        )
    except ValueError:
        # Invalid payload
        raise HTTPException(status_code=400, detail="Invalid payload")
    except stripe.error.SignatureVerificationError:
        # Invalid signature
        raise HTTPException(status_code=400, detail="Invalid signature")

    event_type = event.get("type")
    data_object = event["data"]["object"]

    if event_type == "invoice.payment_succeeded":
        # e.g. recurring subscription payment succeeded
        stripe_customer_id = data_object.get("customer")
        customer_email = data_object.get("customer_email")

        # update user in DB: set subscription_status = "active" etc.
        user = session.exec(select(User).where(User.email == customer_email)).first()

        if user:
            user.stripe_subscription_status = StripeSubscriptionStatus.ACTIVE
            user.stripe_customer_id = stripe_customer_id
            session.add(user)
            session.commit()
    elif event_type == "customer.subscription.deleted":
        stripe_customer_id = data_object.get("customer")

        # update user in DB: set subscription_status = "canceled" etc.
        user = session.exec(
            select(User).where(User.stripe_customer_id == stripe_customer_id)
        ).first()
        if user:
            user.stripe_subscription_status = "canceled"
            user.stripe_customer_id = stripe_customer_id
            session.add(user)
            session.commit()
    elif event_type == "checkout.session.completed":
        # Handle one-time payments (normal products)
        customer_email = data_object.get("customer_email")
        stripe_customer_id = data_object.get("customer")
        payment_status = data_object.get("payment_status")
        amount_total = (
            data_object.get("amount_total", 0) / 100
        )  # Convert from cents to dollars

        if payment_status == "paid":
            # Find user by email or customer ID
            user = None
            if customer_email:
                user = session.exec(
                    select(User).where(User.email == customer_email)
                ).first()
            elif stripe_customer_id:
                user = session.exec(
                    select(User).where(User.stripe_customer_id == stripe_customer_id)
                ).first()

            if user:
                # Update user with payment info
                if stripe_customer_id:
                    user.stripe_customer_id = stripe_customer_id

                # Track one-time purchase
                purchase_data = {
                    "session_id": data_object.get("id"),
                    "amount": amount_total,
                    "currency": data_object.get("currency", "usd"),
                    "timestamp": data_object.get("created"),
                    "payment_intent": data_object.get("payment_intent"),
                }

                # Update one-time purchases (append to existing or create new)
                if user.one_time_purchases:
                    existing_purchases = json.loads(user.one_time_purchases)
                    existing_purchases.append(purchase_data)
                    user.one_time_purchases = json.dumps(existing_purchases)
                else:
                    user.one_time_purchases = json.dumps([purchase_data])

                # Update total spent
                user.total_spent = (user.total_spent or 0) + amount_total

                user.stripe_subscription_status = StripeSubscriptionStatus.ACTIVE
                user.stripe_customer_id = stripe_customer_id

                session.add(user)
                session.commit()
    elif event_type == "payment_intent.succeeded":
        # Backup handler for one-time payments
        customer_email = data_object.get("receipt_email")
        stripe_customer_id = data_object.get("customer")

        if customer_email or stripe_customer_id:
            user = None
            if customer_email:
                user = session.exec(
                    select(User).where(User.email == customer_email)
                ).first()
            elif stripe_customer_id:
                user = session.exec(
                    select(User).where(User.stripe_customer_id == stripe_customer_id)
                ).first()

            if user:
                if stripe_customer_id:
                    user.stripe_customer_id = stripe_customer_id

                user.stripe_subscription_status = StripeSubscriptionStatus.ACTIVE
                user.stripe_customer_id = stripe_customer_id

                session.add(user)
                session.commit()

    return {"status": "success"}


######################
# 3. Subscription Me #
######################


@router.get("/me")
async def subscription_me(current_user: CurrentUser, session: SessionDep):
    user = session.exec(select(User).where(User.email == current_user.email)).first()

    return {
        "stripe_customer_id": user.stripe_customer_id,
        "subscription_status": user.stripe_subscription_status,
        "one_time_purchases": user.one_time_purchases,
        "total_spent": user.total_spent,
    }
