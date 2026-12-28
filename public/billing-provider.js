// Provider abstraction for future Stripe integration.
// Live Stripe credentials are NOT configured and NO real payments are processed.

export const BILLING_PROVIDER = 'none';

export function isLiveBillingEnabled() {
  return false;
}

export async function createCheckoutSession({ planId, parentId, returnUrl } = {}) {
  if (!planId || !['starter', 'premium', 'family'].includes(planId)) {
    throw new Error('Invalid subscription plan');
  }
  return {
    ok: false,
    code: 'BILLING_NOT_CONFIGURED',
    provider: BILLING_PROVIDER,
    plan_id: planId,
    parent_id: parentId || null,
    return_url: returnUrl || null,
    message: 'Live payment processing is not enabled yet. Membership changes run in safe local/staging simulation mode.'
  };
}

export async function cancelProviderSubscription({ subscriptionRef } = {}) {
  return {
    ok: false,
    code: 'BILLING_NOT_CONFIGURED',
    provider: BILLING_PROVIDER,
    subscription_ref: subscriptionRef || null,
    message: 'Live Stripe cancellation is disabled until billing credentials are approved.'
  };
}

export async function issueProviderRefund({ paymentRef, amountGbp } = {}) {
  return {
    ok: false,
    code: 'BILLING_NOT_CONFIGURED',
    provider: BILLING_PROVIDER,
    payment_ref: paymentRef || null,
    amount_gbp: Number(amountGbp || 0),
    message: 'Live Stripe refunds are disabled until billing credentials are approved.'
  };
}

export function verifyWebhookSignature({ rawBody, signatureHeader, webhookSecret } = {}) {
  if (!webhookSecret) {
    return { valid: false, reason: 'Webhook signing secret is not configured.' };
  }
  if (!rawBody || !signatureHeader || !String(signatureHeader).includes('v1=')) {
    return { valid: false, reason: 'Missing or malformed webhook signature header.' };
  }
  // Cryptographic HMAC-SHA256 verification executes server-side inside the Stripe webhook Edge Function.
  return { valid: false, reason: 'Webhook verification must execute server-side with the configured secret.' };
}
