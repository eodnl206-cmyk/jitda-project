const { onRequest } = require('firebase-functions/v2/https');
const { defineSecret } = require('firebase-functions/params');
const appHandler = require('./server');

const upstageApiKey = defineSecret('UPSTAGE_API_KEY');
const kakaoRestApiKey = defineSecret('KAKAO_REST_API_KEY');

exports.api = onRequest({
  region: 'us-central1',
  // 기본 minInstances는 0: 사용하지 않을 때 대기 인스턴스를 유지하지 않습니다.
  maxInstances: 3,
  timeoutSeconds: 60,
  memory: '512MiB',
  secrets: [upstageApiKey, kakaoRestApiKey]
}, appHandler);
