"use client";

export default function TestCheckoutButton() {
  const handleCheckout = async () => {
    const res = await fetch("/api/embedded-checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        priceId: "price_1SSjIzH0AZ0lbQpwUCdD9Jya",
        promotekitReferral: "AFF001TestButtonReferral",
        paymentMode: "payment",
        grade: "A",
        returnPath: "/onboarding",
      }),
    });

    const data = await res.json();

    if (data.id) {
      // Redirect to Stripe Checkout
      const stripe = (window as any).Stripe("pk_test_51R4CDdH0AZ0lbQpwF0vavyGEyzXr6WuJpcXXO550fPFyDHqGmPryysiEoLOAmx43DzppPrIvzDAE2R6u7Phky7Gj007SxnxgWL"); // your publishable key
      stripe.redirectToCheckout({ sessionId: data.id });
    } else {
      console.error("Checkout session creation failed", data);
    }
  };

  return <button onClick={handleCheckout}>Pay (Test)</button>;
}
