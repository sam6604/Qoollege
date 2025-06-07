
from fastapi import APIRouter, HTTPException

import stripe
from pydantic import BaseModel
from sqlmodel import select

from app.api.deps import (
    CurrentUser,
    SessionDep,
)
from app.models.user import (
    User,
)
import os
from fastapi import APIRouter, HTTPException, Request


class CheckoutSessionRequest(BaseModel):
    subscription_type: str = "yearly"  # e.g. "yearly", "monthly", etc.


router = APIRouter(prefix="/subscription", tags=["Subscription"])

# Setup Stripe
stripe.api_key = os.getenv("STRIPE_SECRET_KEY")

if not stripe.api_key:
    raise ValueError("No STRIPE_SECRET_KEY set for Stripe")


STRIPE_WEBHOOK_SECRET = os.getenv("STRIPE_WEBHOOK_SECRET")

if not STRIPE_WEBHOOK_SECRET:
    raise ValueError("No STRIPE_WEBHOOK_SECRET set for Stripe")

@router.post("/webhook")
async def stripe_webhook(request: Request,
                         session: SessionDep):
    payload = await request.body()
    sig_header = request.headers.get("stripe-signature")

    if not sig_header:
        raise HTTPException(status_code=400, detail="Missing stripe-signature header")

    # Verify the signature to ensure it's actually from Stripe.
    try:
        event = stripe.Webhook.construct_event(
            payload=payload,
            sig_header=sig_header,
            secret=STRIPE_WEBHOOK_SECRET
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
            user.stripe_subscription_status = "active"
            user.stripe_customer_id = stripe_customer_id
            session.add(user)
            session.commit()
    elif event_type == "customer.subscription.deleted":
        stripe_customer_id = data_object.get("customer")

        # update user in DB: set subscription_status = "canceled" etc.
        user = session.exec(select(User).where(User.stripe_customer_id == stripe_customer_id)).first()
        if user:
            user.stripe_subscription_status = "canceled"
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
    }
