// AUTO-GENERATED STUB — this module is missing from the source dump.
// Replace with the real implementation when available.
function __makeStub(): any {
  const fn: any = function (..._args: any[]) { return fn }
  return new Proxy(fn, {
    get(_t, p) {
      if (p === Symbol.toPrimitive) return () => ''
      if (p === 'toString') return () => '[stub]'
      return fn
    },
    apply() { return fn },
    construct() { return {} },
  })
}
const __stub: any = __makeStub()

export const BillingType: any = __stub
export const OAuthProfileResponse: any = __stub
export const OAuthTokenExchangeResponse: any = __stub
export const OAuthTokens: any = __stub
export const RateLimitTier: any = __stub
export const ReferralCampaign: any = __stub
export const ReferralEligibilityResponse: any = __stub
export const ReferralRedemptionsResponse: any = __stub
export const ReferrerRewardInfo: any = __stub
export const SubscriptionType: any = __stub
export const UserRolesResponse: any = __stub
export default __stub
