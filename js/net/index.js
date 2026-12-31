// 연결 고르기: firebase-config.js가 채워져 있으면 Firebase, 아니면 체험 모드(같은 컴퓨터의 탭끼리).
//
// 두 연결 방식이 똑같이 제공하는 기능
//   mode                 'firebase' | 'local'
//   uid                  이 기기(탭)의 고유 번호
//   now()                모두가 같은 기준으로 쓰는 현재 시각(ms)
//   createRoom(room)     → 방 코드
//   readRoom(code)       → 방 데이터 또는 null
//   watchRoom(code, cb)  방이 바뀔 때마다 cb(방 데이터 또는 null). 반환값을 부르면 그만 봄
//   update(code, patch)  {'state/phase': 'playing', 'players/uid/correct': 3} 처럼 경로별로 바꿈 (null = 지움)
//   removeRoom(code)
//   serverTime()         '기록하는 순간의 서버 시각'을 뜻하는 값 (보안 규칙이 학생 기기 시계를 믿지 않도록)
import { firebaseConfig } from '../../firebase-config.js';

export const firebaseReady = () => Boolean(firebaseConfig.apiKey && firebaseConfig.databaseURL);

const WAIT_MS = 20000;
// 막혔을 때 끝없이 기다리지 않도록 시간을 정해 두고, 실패하면 다음에 다시 시도할 수 있게 비운다
const withinTime = (job) => new Promise((ok, no) => {
  const timer = setTimeout(() => no(new Error('timeout')), WAIT_MS);
  job.then(ok, no).finally(() => clearTimeout(timer));
});

let connection = null;
export function connect() {
  connection ??= withinTime(firebaseReady()
    ? import('./firebase.js').then((m) => m.connectFirebase(firebaseConfig))
    : import('./local.js').then((m) => m.connectLocal())
  ).catch((err) => {
    connection = null;
    console.warn('연결 실패', err);
    throw Object.assign(new Error('서버에 연결하지 못했어요. 인터넷을 확인하고 새로고침한 뒤 다시 들어와 주세요.'), { cause: err });
  });
  return connection;
}
