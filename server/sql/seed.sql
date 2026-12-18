INSERT INTO users (id, name, email, password, points)
VALUES
    ('u-minji', '김민지', 'minji@deepsolve.demo', NULL, 1000),
    ('u-doyun', '이도윤', 'doyun@deepsolve.demo', NULL, 1000),
    ('u-seoyeon', '박서연', 'seoyeon@deepsolve.demo', NULL, 1000);

-- 앱 시드 (seller_id가 users에 있어야 하므로 users 다음에 넣음)
-- E'...'로 써야 \n이 줄바꿈으로 해석됨
INSERT INTO apps (id, name, tagline, description, category, price, url, screenshot, tool, seller_id, created_at)
VALUES
    ('a-calculator', '심플 계산기', '사칙연산을 빠르게 하는 깔끔한 계산기',
     E'더하기, 빼기, 곱하기, 나누기를 지원하는 계산기예요.\n키보드 숫자 입력도 지원해서 빠르게 계산할 수 있어요.\nClaude Code에게 "간단한 계산기 만들어줘"라고 요청해서 30분 만에 만들었어요.',
     '유틸리티', 200, 'https://hangyu-jo.github.io/vibe-coding/apps/calculator/', '', 'Claude Code', 'u-minji', '2026-11-10T09:00:00.000Z'),
    ('a-timer', '포커스 타이머', '25분 집중, 5분 휴식. 뽀모도로 타이머',
     E'뽀모도로 기법으로 집중력을 높여 주는 타이머예요.\n집중 25분과 휴식 5분을 버튼 하나로 전환할 수 있고, 시간을 직접 정할 수도 있어요.\n공부하거나 일할 때 탭 하나 열어 두고 쓰기 좋아요.',
     '생산성', 300, 'https://hangyu-jo.github.io/vibe-coding/apps/timer/', '', 'Cursor', 'u-doyun', '2026-11-12T09:00:00.000Z'),
    ('a-memo', '한 줄 메모장', '떠오른 생각을 바로 적어 두는 가벼운 메모장',
     E'메모를 쓰고, 목록으로 보고, 필요 없으면 지울 수 있는 메모장이에요.\n메모는 내 브라우저에 저장돼서 다시 열어도 남아 있어요.\n(미리 써보기에서는 저장되지 않아요.)',
     '생산성', 0, 'https://hangyu-jo.github.io/vibe-coding/apps/memo/', '', 'Claude Code', 'u-seoyeon', '2026-11-14T09:00:00.000Z');

-- 구매 시드 (buyer_id, app_id가 각각 users, apps에 있어야 하므로 마지막에 넣음)
-- 시드의 포인트는 구매 기록과 맞지 않지만, db.js와 동작을 같게 하려고 그대로 둠
INSERT INTO purchases (id, buyer_id, app_id, price, created_at)
VALUES
    ('p-1', 'u-doyun', 'a-calculator', 200, '2026-11-13T10:00:00.000Z'),
    ('p-2', 'u-seoyeon', 'a-calculator', 200, '2026-11-14T10:00:00.000Z'),
    ('p-3', 'u-minji', 'a-timer', 300, '2026-11-15T10:00:00.000Z');

