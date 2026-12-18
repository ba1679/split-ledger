import { registerInterfaceMessages } from '../../i18n/runtime.js';

registerInterfaceMessages('consent', {
  eyebrow: ['連接 Claude', 'Connect Claude'],
  intro: ['讓 Claude 幫你記帳', 'Track expenses with Claude'],
  tagline: ['好好旅行，\n每一筆都記得。', 'Travel well.\nRemember every expense.'],
  blurb: [
    '用 Claude 對話記帳，帳本仍由你掌握。',
    'Log expenses in Claude. You stay in control of your ledger.',
  ],
  heading: ['確認連接 Claude', 'Confirm connection to Claude'],
  permissions: ['確認連線權限', 'Review permissions'],
  account: [
    '你將以 {{name}} 的旅帳帳號連接',
    'You’re connecting with {{name}}’s Travel Ledger account.',
  ],
  can: ['Claude 可以', 'Claude can'],
  read: [
    '查看你目前可存取的旅行、同行者與本人應付',
    'View your trips, companions and what you owe',
  ],
  write: ['依你的要求新增單筆支出', 'Add a single expense at your request'],
  limit: ['只限你目前有權存取的資料', 'Access is limited to data you can currently view.'],
  revoke: ['你可以稍後從全站設定撤銷連線。', 'You can revoke access later in App settings.'],
  approve: ['同意並連接', 'Allow and connect'],
  deny: ['拒絕', 'Deny'],
  submitting: ['正在送出決定', 'Sending your decision'],
  loading: ['正在載入授權請求', 'Loading permission request'],
  unavailable: ['暫時無法載入授權請求', 'Unable to load the request right now'],
  retry: ['重試', 'Retry'],
  expired: ['連線已失效', 'This request is no longer valid'],
  restart: ['請回 Claude 重新開始。', 'Return to Claude and start again.'],
  home: ['回旅帳', 'Back to Travel Ledger'],
});

registerInterfaceMessages('connections', {
  title: ['已連接的服務', 'Connected services'],
  back: ['返回全站設定', 'Back to App settings'],
  intro: ['你可以管理從其他服務連接旅帳的權限。', 'Manage how other services access your ledger.'],
  loading: ['連線載入中…', 'Loading connections…'],
  error: ['無法載入連線', 'Could not load connections'],
  empty: ['尚未連接服務', 'No connected services'],
  emptyHint: [
    '授權其他服務存取旅帳後，就能在這裡管理連線。',
    'Services you authorize will appear here.',
  ],
  connected: ['已連接', 'Connected'],
  permissions: [
    '可查看旅行與本人應付，並依要求新增支出。',
    'Can view trips and what you owe, and add expenses at your request.',
  ],
  hint: [
    '撤銷後，Claude 必須重新取得你的同意才能存取旅帳。',
    'After revocation, Claude will need your permission again to access your ledger.',
  ],
  revoke: ['撤銷連線', 'Revoke access'],
  confirm: ['撤銷 Claude 連線？', 'Revoke Claude access?'],
  impact: [
    'Claude 將無法再讀取或新增旅帳資料。已記錄的支出會保留。',
    'Claude will no longer be able to read or add ledger data. Existing expenses will be kept.',
  ],
  keep: ['保留連線', 'Keep connected'],
  failed: ['無法撤銷連線，請重試。', 'Could not revoke access. Try again.'],
  busy: ['正在撤銷連線…', 'Revoking access…'],
  checking: ['正在查證撤銷結果…', 'Checking access…'],
  unknown: ['撤銷結果待確認', 'Revocation not confirmed'],
  check: ['重新查證', 'Check again'],
  active: ['原連線仍可使用', 'The original connection is still active'],
  revoked: ['已撤銷 Claude 連線', 'Claude access revoked'],
  expired: ['Claude 連線已過期', 'Claude connection expired'],
  disconnected: ['未連接', 'Disconnected'],
  restart: [
    '如需重新連接，請從 Claude 再次授權。',
    'To reconnect, authorize access again from Claude.',
  ],
});
