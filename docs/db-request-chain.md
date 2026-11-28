# DB 요청 처리 레이어 지도

`eoulleong.request()`는 마이그레이션마다 이전 함수를 `request_before_*`로 이름을 바꾸고 감싸는 방식으로 쌓였어요.
위에서 아래로 바깥 → 안쪽 순서이고, 각 레이어가 직접 다루는 op를 적었어요. 요청은 바깥부터 들어가 안쪽으로 내려가요.

주의: `request_before_X`라는 이름은 'X 기능을 붙이기 직전의 함수'라는 뜻이라, 그 안의 로직은 X가 아니라 바로 앞 마이그레이션의 것이에요.

자동 생성 파일이에요. 마이그레이션을 추가한 뒤 `node scripts/db-chain-map.mjs`로 다시 만들어 주세요.

레이어 23개 · 전체 1070줄

| # | 함수 | 줄 | 직접 다루는 op |
| - | - | - | - |
| 1 | `request` | 13 | `bootstrap` |
| 2 | `request_before_official_programs` | 28 | - |
| 3 | `request_before_admin_stats` | 41 | `board.create` `board.feed` `board.thread` `board.vote` |
| 4 | `request_before_polls` | 56 | `board.feed` `board.thread` `bootstrap` `profile.look` `snapshot` |
| 5 | `request_before_look` | 13 | `board.thread` |
| 6 | `request_before_thread_proposal` | 24 | `bootstrap` `chat.read` `snapshot` |
| 7 | `request_before_chat_unread` | 17 | `bootstrap` |
| 8 | `request_before_cancelled_past` | 28 | `board.create` `image.upload` |
| 9 | `request_before_post_photos` | 66 | `bootstrap` `event.cancel` `event.join` `notify.list` `notify.read` `order.confirm` `order.reserve` `order.schedule` `proposal.create` `proposal.respond` `push.subscribe` `push.unsubscribe` `question.answer` `question.ask` |
| 10 | `request_before_notifications` | 76 | `admin.report.resolve` `admin.reports` `block.add` `block.list` `block.remove` `proposal.create` `report.create` `snapshot` |
| 11 | `request_before_safety` | 41 | `question.answer` `question.ask` `question.list` |
| 12 | `request_before_questions` | 16 | `interest.set` |
| 13 | `request_before_exercise` | 21 | `order.create` `order.reserve` |
| 14 | `request_before_order_options` | 26 | `order.schedule` `snapshot` |
| 15 | `request_before_order_schedule` | 15 | `order.create` `order.reserve` |
| 16 | `request_before_order_tbd` | 33 | `bootstrap` `drop.clear` `drop.set` `snapshot` |
| 17 | `request_before_drop_points` | 55 | `bootstrap` `ride.depart` `snapshot` |
| 18 | `request_before_ride_arrival` | 11 | - |
| 19 | `request_before_proposer_consent` | 107 | `board.feed` `bootstrap` `greeting.attend` `greeting.draft` `greeting.enter` `greeting.prepare` `greeting.propose` `greeting.read` `greeting.send` |
| 20 | `request_before_greetings` | 82 | `bootstrap` `plan.cancel` `plan.confirm` `plan.extend` `plan.get` `plan.prepare` `plan.save` `plan.start` `plan.vote` |
| 21 | `request_before_coordination` | 86 | `board.comment.create` `board.comment.delete` `board.comment.update` `board.create` `board.delete` `board.feed` `board.like` `board.thread` `board.update` `bootstrap` |
| 22 | `request_before_board` | 71 | `bootstrap` `event.cancel` `event.join` `event.leave` `order.%` `order.confirm` `order.create` `order.reserve` `order.withdraw` `snapshot` |
| 23 | `request_before_orders` | 144 | `admin.queue` `bootstrap` `event.cancel` `event.create` `event.join` `event.leave` `interest.set` `message.delete` `message.send` `persona.update` `plan.update` `proposal.create` `proposal.respond` `reflection.set` `snapshot` `verification.request` `verification.review` |
