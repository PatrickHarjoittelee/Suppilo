// TEST only. Deployment-specific public origin and GIS client ID will be
// pinned here after the isolated gateway has passed its setup checks.
// No endpoint supplied by localStorage, query parameters or a form is used.
globalThis.suppiloBillingGatewayConfig = Object.freeze({
  environment: 'TEST',
  origin: null,
  googleClientId: null
});
