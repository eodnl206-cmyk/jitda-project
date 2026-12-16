const { onRequest } = require('firebase-functions/v2/https');
const { defineSecret } = require('firebase-functions/params');
const appHandler = require('./server');

const upstageApiKey = defineSecret('UPSTAGE_API_KEY');
const kakaoRestApiKey = defineSecret('KAKAO_REST_API_KEY');

exports.api = onRequest({
  region: 'us-central1',
  minInstances: 1,
  timeoutSeconds: 60,
  memory: '512MiB',
  secrets: [upstageApiKey, kakaoRestApiKey]
}, appHandler);
