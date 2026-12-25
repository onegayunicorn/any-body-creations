// CSRF token
var meta = document.querySelector('meta[name="csrf-token"]');

if (!meta) {
  meta = document.createElement('meta');
  meta.name = 'csrf-token';
  document.head.append(meta);
}

meta.setAttribute('content', 'ki2NXbjbQdj1onTCoOKmGjUiQnzKBpwulkQZnt6D3r_mNjfdVbLvwwOH7sIi5j5AMiXTxw44FM5rYzo2jcV1eQ');
setToken();


//<![CDATA[
window.gon || (window.gon={});gon.cookies_map={"username":"_cgtrader_utoken","uuid":"_cgtrader_uuid","user_email":"_cgtrader_euid","tracking_check":"_cgtrader_cookies_check","tip_shown_at":"_cgtrader_tpsa07","tip_shown":"_cgtrader_tpsw09","cookies_policy_closed":"_cgtrader_cpsa48","items_listing_per_page":"_cgtrader_673cc0","items_search_per_page":"_cgtrader_389537","per_page_changed":"_cgtrader_900403","anonymous_id":"_cgtrader_auid99","user_subscriptions_modal_cosed":"_cgtrader_usmc84","last_time_modal_seen":"_cgtrader_lsttms","first_visit":"_cgtrader_f1r57v","signin_succeeded":"_cgtrader_slsd89","signup_succeeded":"_cgtrader_sssd90","track_purchase":"_cgtrader_trkprc","purchase_verification":"_cgtrader_purver","fingerprint_fp":"_cgtrader_fingerprint_fp","fingerprint_hardware":"_cgtrader_fingerprint_hardware","fingerprint_locales":"_cgtrader_fingerprint_locales","fingerprint_permissions":"_cgtrader_fingerprint_permissions","fingerprint_plugins":"_cgtrader_fingerprint_plugins","fingerprint_screen":"_cgtrader_fingerprint_screen","fingerprint_system":"_cgtrader_fingerprint_system","fingerprint_webgl":"_cgtrader_fingerprint_webgl"};gon.js_success_message=null;gon.js_error_message=null;gon.autohide=null;
//]]>


      var initialDataLayerSettings = {"logged":"Guest","ab_t":["add_to_cart_primary_cta","new_checkout_flow_v2","new_homepage","new_search_suggestion_list","search_subscription_strip","subscription_per_model_copy","subscriptions"],"ab_v":"{\"add_to_cart_primary_cta\":true,\"new_checkout_flow_v2\":true,\"new_homepage\":true,\"new_search_suggestion_list\":true,\"search_subscription_strip\":true,\"subscription_per_model_copy\":true,\"subscriptions\":true}"};

      dataLayer = window.dataLayer || [];

      dataLayer.push({
        event: 'gtm_user_data_load',
        ...initialDataLayerSettings
      });

      var overrideReferrer = false;

      if (overrideReferrer) {
        dataLayer.push({ Referrer: 'https://www.cgtrader.com/' });
      }

      customDataLayer = [];

      var item;

      if (gon.gtm_view_item != null) {
        item = gon.gtm_view_item;
        customDataLayer.push({
          event: 'productDetailView',
          ecommerce: {
            detail: {
              products: [item]
            }
          }
        });
      }
    

window.pageConfig = {...window.pageConfig, ...{"menuUserInfo":[{},{"publishing":{"url":"/profile/upload/model","icon":"upload","text":"Upload 3D Model","keyword":"Upload 3D Model"},"myModels":{"url":"/profile/models","icon":"details","text":"My models","keyword":"My Models"},"mySales":{"url":"/profile/sales","icon":"wallet","text":"My sales","keyword":"My Sales"}},{"purchases":{"url":"/profile/purchases","icon":"inbox","text":"My Purchases","keyword":"Purchases"},"wishlist":{"url":"/profile/wish-lists","icon":"bookmark","text":"Wishlist","keyword":"Wish List"}},{"projects":{"url":"/profile/projects","icon":"folder-person","text":"My 3D Projects","keyword":"3D Jobs Applications"},"newProjects":{"url":"/3d-modeling-jobs/new","icon":"folder-add","text":"Post a Project","keyword":"Post project"},"freelancers":{"url":"/3d-modeling-jobs/browse","icon":"format-list-bullets","text":"Find New 3D Projects","keyword":"3D Jobs Offers"}},{"admin":{},"profile":{"url":false,"icon":"portrait","text":"Public Profile","keyword":"Public Profile"},"settings":{"url":"/profile/settings","icon":"settings","text":"Account Settings","keyword":"Account Settings"}}],"displayLoyaltyWidget":true,"isCurrentUser":false,"newRoyaltyUi":true,"showCartAds":true,"subscriptionTopbar":true,"enableBuyNow":false,"subscriptionFlowEnabled":true,"aiCreatorAvatarEnabled":false,"enableHunyuanSegmentation":false,"enableMeshyRemesh":false,"enableMeshyLowPoly":false,"enableAnimation":false,"enableAutoSplit":false,"previewPageSizeFields":false,"cart":{"size":0,"value":0,"creditsAvailable":20.0,"saleOffTitle":"Limited discount","saleOffColor":"red","isSaleOff":true,"isCreditsEnabled":true,"applicableCldValue":25.0,"itemIds":[],"cartItemIds":[],"totalPrice":0,"saleThreshold":null},"threeDStudioSubscriptionPrice":"$9.99","threeDStudioSubscriptionOriginalPrice":"$24.99","threeDStudioSubscriptionMonthlyModels":25,"threeDStudioSubscriptionPaymentFormUrl":"https://subscriptions.cgtrader.com/profile/subscription/payment-form","threeDStudioSubscriptionUpgradeUrl":"https://subscriptions.cgtrader.com/profile/subscription/upgrade","threeDStudioFreeTrialAvailable":true,"subscriptionCampaign":null,"promoDefault":null,"subscriptionCampaignEligible":null,"subscriptionCoupons":true,"subscriptionStripTopVariant":null,"newAiStudioFlowEnabled":false,"cart_items":[],"saleOff":{"useTimer":true,"content":"Limited discount","discount":70,"discountPhrase":"up to","endsAt":1798178400000,"secondaryColor":"red","visible":false},"features":{"rcaptcha":false,"lcaptcha":false,"acaptcha":true},"iterableInBrowserMessageApiKey":"73facc8bab944cf0bef377d0599a5dcd","showUseCasesSection":true,"showUseCasesFor3dModels":false,"isActiveSubscriber":false,"subscriptionTier":null,"subscriptionScheduledForCancellation":false,"pausedSubscriptionTier":null,"subscriptionLimitReached":false,"forceNoAiLicense":true,"cleverPushEnabled":true,"subscriptionListingUpsellBlock":true,"subscriptionNudgesEnabled":true,"premiumExposed":true,"subscriptionV17CatalogEnabled":true,"premiumCheckoutAvailable":true} }
// Written before the events so a component mounting after this script still sees the
// config landed; anything throwing later (initSaleOff, mtcaptcha, GSI) must not strand it.
window.pageConfig.servicesLoaded = true;
window.dispatchEvent(new Event('window-config-loaded'));
window.dispatchEvent(new Event('full-page-config-loaded'));

initSaleOff();

; (function () {
  window.mt_verifiedcb = function () {
    const tokenElement = document.getElementById('mtcaptcha-token')
    if (tokenElement) {
      tokenElement.value = mtcaptcha.getVerifiedToken('login-captcha') || mtcaptcha.getVerifiedToken('registration-captcha') || mtcaptcha.getVerifiedToken('agreement-captcha')
    }
  }

  const loginCaptchaEnabled = typeof pageConfig != 'undefined' && pageConfig.features && pageConfig.features.lcaptcha
  const registrationCaptchaEnabled = typeof pageConfig != 'undefined' && pageConfig.features && pageConfig.features.rcaptcha
  const agreementCaptchaEnabled = window.gon && window.gon.features && window.gon.features.acaptcha
  const checkoutGuestCaptchaPresent = !!document.getElementById('checkout-guest-captcha')

  window.mtcaptchaConfig = {
    'sitekey': 'MTPublic-TJDaU2Yyi',
    'loadAnimation': 'false',
    'verified-callback': 'mt_verifiedcb',
    'render': 'explicit',
    'renderQueue': [
      'main-captcha',
      ...loginCaptchaEnabled ? ['login-captcha'] : [],
      ...registrationCaptchaEnabled ? ['registration-captcha'] : [],
      ...agreementCaptchaEnabled ? ['agreement-captcha'] : [],
      ...checkoutGuestCaptchaPresent ? ['checkout-guest-captcha'] : []
    ],
    'autoFormValidate': 'true',
    // Force a visible MTCaptcha challenge on the checkout lockout surface even
    // when the account has Low Friction Invisible Captcha enabled. Scoped to
    // pages that render #checkout-guest-captcha so fast pages (login,
    // registration, agreement) keep their existing adaptive behaviour.
    ...checkoutGuestCaptchaPresent ? { 'lowFrictionInvisible': 'force-visible' } : {},
  }

  var mt_service = document.createElement('script')
  mt_service.async = true
  mt_service.src = 'https://service.mtcaptcha.com/mtcv1/client/mtcaptcha.min.js'

  var mt_service2 = document.createElement('script')
  mt_service2.async = true
  mt_service2.src =
    'https://service2.mtcaptcha.com/mtcv1/client/mtcaptcha2.min.js'

  const appendableDOMElement =
    document.getElementsByTagName('head')[0] ||
    document.getElementsByTagName('body')[0]

  let scriptsAppended = false

  const appendScripts = () => {
    if (!scriptsAppended) {
      appendableDOMElement.appendChild(mt_service)
      appendableDOMElement.appendChild(mt_service2)
      scriptsAppended = true
    }
  }

  window.appendMTCaptcha = () => {
    appendScripts()
  }
})()
;


window.awsWafCookieDomainList = ['.cgtrader.com'];
(function () {
  var sdk;

  // Also called by ensureWafToken: on fast pages a visitor can ask for a sign-in code before window load.
  window.loadAwsWafSdk = function () {
    if (sdk) return sdk;

    sdk = new Promise(function (resolve) {
      var script = document.createElement('script');
      script.src = 'https://d771489bcc71.edge.sdk.awswaf.com/d771489bcc71/2219eb5896dc/challenge.js';
      script.async = true;
      script.onload = resolve;
      script.onerror = resolve;
      document.head.appendChild(script);
    });

    return sdk;
  };

  if (document.readyState === 'complete') {
    window.loadAwsWafSdk();
  } else {
    window.addEventListener('load', function () {
      window.loadAwsWafSdk();
    });
  }
})();


function loadGSI() {
  const googleGSIClientElement = document.createElement('div');
  googleGSIClientElement.setAttribute('id', 'g_id_onload');
  googleGSIClientElement.setAttribute('data-client_id', '384137931828-5gkrf9cnsc7bard9mvaep6urjsftgdda.apps.googleusercontent.com');
  googleGSIClientElement.setAttribute('data-login_uri', window.location.origin + '/users/auth/google_oauth2');
  googleGSIClientElement.setAttribute('data-authenticity_token', meta.content);
  document.body.prepend(googleGSIClientElement);

  const googleGSIClientScript = document.createElement('script');
  googleGSIClientScript.setAttribute('src', 'https://accounts.google.com/gsi/client');
  googleGSIClientScript.setAttribute('async', 'async');
  googleGSIClientScript.setAttribute('defer', 'defer');
  document.body.appendChild(googleGSIClientScript);
}

// This script is evaluated soon after DOMContentLoaded, often before window load and hydration finish.
// One Tap is not needed for the first interaction, so it waits for window load and then for an idle browser.
function scheduleGSI() {
  if (window.pageConfig.isCurrentUser) return;

  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(loadGSI, { timeout: 5000 });
  } else {
    setTimeout(loadGSI, 1000);
  }
}

if (document.readyState === 'complete') {
  scheduleGSI();
} else {
  window.addEventListener('load', scheduleGSI);
}

