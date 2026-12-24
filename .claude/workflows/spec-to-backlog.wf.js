export const meta = {
  name: 'spec-to-backlog',
  description: 'Đọc docs/* + specs/INPUT.md → SRS theo nhóm module song song → hợp nhất → DESIGN + 2 lens phản biện → epic → backlog + task file',
  whenToUse: 'Khi specs/ và tasks/ còn rỗng, đã có nguồn yêu cầu, và user yêu cầu tường minh chạy workflow này (thường qua /autopilot --autonomous). Không hỏi được chủ dự án giữa chừng: mọi điểm tự quyết thành [ASSUMED], non-negotiable vẫn ở trạng thái [ĐỀ XUẤT] cho tới khi chủ dự án chốt.',
  phases: [
    { title: 'Extract', detail: 'trích text nguồn yêu cầu ra thư mục tạm' },
    { title: 'Scope', detail: 'chia nhóm module từ nguồn + module đề xuất trong CLAUDE.md' },
    { title: 'SRS', detail: 'một agent cho mỗi nhóm module, viết FR/NFR/BR' },
    { title: 'Merge', detail: 'hợp nhất 5 file spec lõi, khử trùng ID, depth enforcement' },
    { title: 'Design', detail: 'DESIGN.md 9 section + 2 lens phản biện + sửa + kiểm cổng' },
    { title: 'Backlog', detail: 'suy epic, sinh task file song song, hợp nhất BACKLOG.md' },
  ],
}

// Subagent chạy với cwd = project dir; workflow sandbox không có Node API.
const ROOT = args?.root || '.'
const TXT = args?.tmp || '/tmp/baucua-spec'

phase('Extract')
const extracted = await agent(
  `Chạy trong repo Bầu Cua Team tại ${ROOT}. Tạo thư mục ${TXT} và trích text mọi nguồn yêu cầu:\n` +
  `- ${ROOT}/docs/*.pdf → pdftotext -layout (không có thì Read với pages, tối đa 20 trang/lần)\n` +
  `- ${ROOT}/docs/*.docx → pandoc -t gfm\n` +
  `- ${ROOT}/docs/*.md (trừ README.md) và ${ROOT}/specs/INPUT.md → copy nguyên\n` +
  `Mỗi nguồn một file trong ${TXT}, tên giữ nguyên basename. KHÔNG ghi gì vào docs/.\n` +
  `Trả về ĐÚNG một dòng: danh sách "<file>:<số dòng>" cách nhau bởi dấu phẩy, hoặc "EMPTY" nếu không có nguồn nào.`,
  { label: 'extract-source', phase: 'Extract', effort: 'low' },
)
if (!extracted || String(extracted).trim() === 'EMPTY') {
  log('Không có nguồn yêu cầu trong docs/ hoặc specs/INPUT.md — dừng.')
  return { stopped: 'no-source' }
}

const SCOPE_SCHEMA = {
  type: 'object',
  required: ['groups', 'outOfScopeModules'],
  properties: {
    groups: {
      type: 'array',
      items: {
        type: 'object',
        required: ['key', 'file', 'scope', 'src'],
        properties: {
          key: { type: 'string', description: 'mã module, vd "BET+LEDG"' },
          file: { type: 'string', description: 'slug file specs/features/<file>.md' },
          scope: { type: 'string', description: 'phạm vi hành vi của nhóm' },
          src: { type: 'string', description: 'đoạn nguồn tập trung: file + mục' },
        },
      },
    },
    outOfScopeModules: { type: 'array', items: { type: 'string' }, description: 'module đề xuất trong CLAUDE.md mà nguồn không cần' },
  },
}

phase('Scope')
const scope = await agent(
  `Đọc toàn bộ ${TXT}/* (nguồn yêu cầu Bầu Cua Team) và mục "Module code" trong CLAUDE.md.\n` +
  `Chia module trong scope thành 4–7 NHÓM theo bề mặt kỹ thuật độc lập, để mỗi nhóm viết spec riêng ` +
  `mà không giẫm chân nhóm khác. Gợi ý gom: AUTH+PLAY · SESS (xới theo ngày, host) · ROUND (vòng đời lượt, xúc xắc) · ` +
  `BET+LEDG (luật cược, settlement, ledger, số dư) · RT · STAT · UI+SEC+OPS — điều chỉnh theo nguồn thật, bỏ module ` +
  `nguồn không cần (ghi vào outOfScopeModules), thêm module mới nếu nguồn đòi. CHAT là v1.1, PAY không bao giờ (R9).\n` +
  `Với mỗi nhóm: scope (hành vi cụ thể nhóm phải phủ) và src (file + mục nguồn liên quan).`,
  { label: 'scope-modules', phase: 'Scope', schema: SCOPE_SCHEMA },
)
const GROUPS = scope?.groups || []
if (!GROUPS.length) return { stopped: 'scope-failed' }
log(`${GROUPS.length} nhóm module · ngoài scope: ${(scope.outOfScopeModules || []).join(', ') || 'không có'}`)

const SRS_SCHEMA = {
  type: 'object',
  required: ['module', 'file', 'frCount', 'nfrCount', 'assumptions', 'gaps'],
  properties: {
    module: { type: 'string' },
    file: { type: 'string', description: 'đường dẫn file đã ghi' },
    frCount: { type: 'integer' },
    nfrCount: { type: 'integer' },
    assumptions: { type: 'array', items: { type: 'string' }, description: 'điểm [ASSUMED] cần chủ dự án review' },
    gaps: { type: 'array', items: { type: 'string' }, description: 'đoạn nguồn chưa map được thành FR' },
  },
}

phase('SRS')
const srs = await parallel(GROUPS.map((g) => () =>
  agent(
    `Viết một phần SRS cho Bầu Cua Team trong repo ${ROOT}.\n\n` +
    `ĐỌC: ${ROOT}/.claude/skills/specify/SKILL.md (quy tắc viết FR, ví dụ FR-ROUND-004) và nguồn ở ${TXT}/*.\n\n` +
    `PHẠM VI — nhóm ${g.key}: ${g.scope}\nNguồn tập trung: ${g.src}\n\n` +
    `GHI RA: ${ROOT}/specs/features/${g.file}.md\n` +
    `Mỗi FR: ID FR-{MODULE}-{NNN} (đánh số từ 001 trong module), câu EARS (SHALL chỉ ở mệnh đề hệ quả), ` +
    `Given/When/Then, priority Must/Should/Could/Won't, nguồn (file + mục, hoặc INPUT <ngày>), liên quan R nào. ` +
    `NFR: ID NFR-{TYPE}-{NNN} với metric + cách đo. Luật cược và luật trả thưởng: BR-{MODULE}-{NNN} kèm bảng ví dụ số cụ thể.\n` +
    `Đối chiếu MỌI con số luật trong nguồn (bảng, công thức, ví dụ một lượt); lệch nhau thì ghi vào gaps và chọn có lý do ` +
    `kèm [ASSUMED], không chọn im lặng.\n` +
    `Mỗi FR happy path phải có FR nhánh lỗi liên quan: cược khi lượt không BETTING, mệnh giá sai, vượt trần, vượt số dư, ` +
    `request trùng (idempotency), lắc trùng, player thường gọi API host, cookie sai chữ ký/hết hạn, sai mật khẩu chung + ` +
    `rate limit, xới FINISHED, host offline, mất realtime, qua ngày khi lượt đang mở.\n` +
    `Điểm phải giả định: [ASSUMED] kèm lý do. Đoạn nguồn không map được: liệt kê vào gaps.`,
    { label: `srs:${g.key}`, phase: 'SRS', schema: SRS_SCHEMA },
  ),
))
const ok = srs.filter(Boolean)
const dropped = GROUPS.filter((g, i) => !srs[i]).map((g) => g.key)
if (dropped.length) log(`SRS THIẾU nhóm: ${dropped.join(', ')} — merge sẽ ghi rõ là lỗ hổng.`)
log(`SRS: ${ok.length}/${GROUPS.length} nhóm — ${ok.reduce((n, r) => n + r.frCount, 0)} FR, ${ok.reduce((n, r) => n + r.nfrCount, 0)} NFR.`)

// Barrier hợp lệ: merge cần TOÀN BỘ file nhóm để khử trùng ID và gỡ mâu thuẫn chéo.
phase('Merge')
const merged = await agent(
  `Hợp nhất ${ROOT}/specs/features/*.md thành SRS lõi của Bầu Cua Team.\n\n` +
  `ĐỌC: ${ROOT}/.claude/skills/specify/SKILL.md, các template ở ${ROOT}/.claude/skills/specify/templates/, ` +
  `toàn bộ ${ROOT}/specs/features/*.md, nguồn ở ${TXT}/*.\n\n` +
  `GHI RA theo đúng cấu trúc template: specs/OVERVIEW.md, specs/FUNCTIONAL.md, specs/NON_FUNCTIONAL.md, ` +
  `specs/TECHNICAL.md (stack nguồn không nói thì [DECISION NEEDED] + 2 phương án; bảng §Lệnh chuẩn để TBD; §Golden test ` +
  `theo template), specs/BOUNDARIES.md (R1–R12 thành NEVER/ALWAYS/ASK + §Boundary scan).\n` +
  `KHÔNG sửa CLAUDE.md và KHÔNG bỏ nhãn [ĐỀ XUẤT] — non-negotiable chỉ chủ dự án chốt được.\n` +
  `Luật trả thưởng và luật cược: một bộ BR-* duy nhất trong FUNCTIONAL, mâu thuẫn giữa các nhóm hoặc trong nguồn ghi vào ` +
  `"Mâu thuẫn nguồn đã gỡ".\n` +
  `Chạy Depth Enforcement Pass 6 bước, ghi kết quả cuối FUNCTIONAL.md. Mọi [ASSUMED] vào OVERVIEW §9 Giả định chờ xác nhận.\n` +
  `Nhóm SRS bị thiếu: ${JSON.stringify(dropped)}. Gaps các nhóm báo lại: ${JSON.stringify(ok.flatMap((r) => r.gaps).slice(0, 80))}\n` +
  `Mỗi gap: bổ sung FR hoặc ghi vào scope OUT kèm lý do. Không im lặng bỏ qua.\n\n` +
  `Trả về: tổng FR, tổng NFR, tổng BR, số ID trùng đã gỡ, số mâu thuẫn đã xử lý, danh sách [ASSUMED].`,
  { label: 'merge-srs', phase: 'Merge' },
)

// /tasks đòi DESIGN.md ở cổng vào; backlog sinh từ FR mà chưa có quyết định kiến trúc
// là backlog của một hệ thống chưa ai thiết kế.
phase('Design')
const DESIGN_CRITIQUE = {
  type: 'object',
  required: ['findings'],
  properties: {
    findings: {
      type: 'array',
      items: {
        type: 'object',
        required: ['severity', 'section', 'issue', 'fix'],
        properties: {
          severity: { type: 'string', enum: ['BLOCKER', 'MAJOR', 'MINOR'] },
          section: { type: 'string', description: 'section 1-9 của DESIGN.md' },
          issue: { type: 'string' },
          fix: { type: 'string' },
        },
      },
    },
  },
}

// Một agent viết cả 9 section: data model ràng buộc state machine, state machine ràng buộc
// settlement và error handling. Fan out theo section sinh 9 mảnh không khớp nhau.
await agent(
  `Viết ${ROOT}/specs/DESIGN.md cho Bầu Cua Team (Phase 2 — PLAN).\n\n` +
  `ĐỌC: ${ROOT}/.claude/skills/plan/SKILL.md (9 section BẮT BUỘC — đọc kỹ từng section yêu cầu gì) và ` +
  `toàn bộ specs/{OVERVIEW,FUNCTIONAL,NON_FUNCTIONAL,TECHNICAL,BOUNDARIES}.md.\n\n` +
  `Mỗi quyết định ghi LÝ DO và PHƯƠNG ÁN ĐÃ LOẠI. Mỗi section trace tới FR/NFR/BR. Diagram Mermaid.\n` +
  `Stack còn [DECISION NEEDED] trong TECHNICAL: KHÔNG tự chốt — giữ [DECISION NEEDED] với 2 phương án + tiêu chí, ` +
  `và thiết kế các section không phụ thuộc stack. Stack đã chốt: điền bảng §Lệnh chuẩn bằng lệnh thật.\n` +
  `Section 3 (state machine xới và lượt) và 5 (betting + settlement + ledger) là chỗ dễ sai nhất — sinh xúc xắc và ` +
  `settlement trong CÙNG một transaction, LOCKED → SETTLED là update có điều kiện, ledger chỉ INSERT có unique theo bet, ` +
  `đặt cược có idempotency key, bảng race kèm cơ chế DB chặn từng ca.\n\n` +
  `Trả về: số section đã viết, danh sách [DECISION NEEDED] còn treo.`,
  { label: 'design', phase: 'Design' },
)

// Hai lens: DESIGN hỏng theo hai kiểu độc lập — mâu thuẫn nội tại, và lệch khỏi spec.
const designFindings = (await parallel([
  () => agent(
    `Soi ${ROOT}/specs/DESIGN.md qua lens NHẤT QUÁN KIẾN TRÚC. Nhiệm vụ là TÌM MÂU THUẪN giữa các section.\n` +
    `- Section 1 chốt chỉ module game sinh xúc xắc (gọi từ round), chỉ module ledger ghi coin_transactions/session_players.balance, ` +
    `route handler mỏng: section nào sau đó vi phạm?\n` +
    `- Section 2 vs 3: state machine xới/lượt có field + constraint tương ứng trong data model không? CANCELLED có hoàn cược?\n` +
    `- Section 3 vs 5: điểm trừ xu trùng transition nào (đặt cược khi BETTING), trả thưởng trùng LOCKED → SETTLED? ` +
    `Huỷ lượt hoàn cược đúng một lần? Kết thúc xới khi lượt còn mở xử lý ra sao?\n` +
    `- Section 4 vs 5: xúc xắc có thể được sinh trước khi LOCKED hoặc sinh lại khi lắc trùng không?\n` +
    `- Section 6: broadcast có chắc chắn sau commit không? Snapshot có field bí mật không? Client có đường ghi trạng thái nào?\n` +
    `- Section 7: kiểm quyền host là policy chung hay rải từng endpoint? Actor có bao giờ lấy từ request body?\n` +
    `- Section 9: mỗi lỗi có state tương ứng ở section 3 và hành vi ledger tương ứng ở section 5 không?\n` +
    `Mỗi finding nêu rõ hai chỗ mâu thuẫn nhau.`,
    { label: 'lens:coherence', phase: 'Design', schema: DESIGN_CRITIQUE },
  ),
  () => agent(
    `Soi ${ROOT}/specs/DESIGN.md qua lens TRUY NGUỒN SPEC. Nhiệm vụ là TÌM CHỖ LỆCH KHỎI SPEC.\n` +
    `Đọc thêm specs/FUNCTIONAL.md, specs/NON_FUNCTIONAL.md, specs/BOUNDARIES.md.\n` +
    `- Section nào KHÔNG trace được tới FR/NFR/BR? (over-engineering)\n` +
    `- FR/NFR quan trọng nào KHÔNG được section nào cover? Đặc biệt NFR về độ trễ realtime, race, nhất quán ledger, ` +
    `polling fallback, mobile và a11y.\n` +
    `- Công thức trả thưởng ở section 4 có khớp từng dòng bảng ví dụ của BR-* không?\n` +
    `- Rule nào trong R1–R12 KHÔNG có chỗ nào trong DESIGN thi hành? Nêu đích danh rule và section đáng lẽ phải nói.\n` +
    `- [DECISION NEEDED] nào thực ra đã bị quyết ngầm ở section khác?\n` +
    `- Quyết định nào có kết luận mà không có lý do + phương án đã loại?`,
    { label: 'lens:traceability', phase: 'Design', schema: DESIGN_CRITIQUE },
  ),
])).filter(Boolean).flatMap((c) => c.findings || []).filter((f) => f.severity !== 'MINOR')

if (designFindings.length) {
  log(`DESIGN.md: ${designFindings.length} finding BLOCKER/MAJOR cần sửa.`)
  await agent(
    `Sửa ${ROOT}/specs/DESIGN.md theo các finding dưới đây, TẠI CHỖ bằng Edit, giữ nguyên phần không bị nêu.\n\n` +
    `${JSON.stringify(designFindings, null, 1)}\n\n` +
    `Với mỗi finding: sửa, hoặc giải thích vì sao finding sai. Trả về: đã sửa <n>/<m>, finding bị bác kèm lý do.`,
    { label: 'fix:design', phase: 'Design' },
  )
} else {
  log('DESIGN.md: không có finding BLOCKER/MAJOR.')
}

const GATE_SCHEMA = {
  type: 'object',
  required: ['decisionsNeeded', 'tbdCommands', 'pendingSections'],
  properties: {
    decisionsNeeded: { type: 'array', items: { type: 'string' } },
    tbdCommands: { type: 'array', items: { type: 'string' }, description: 'tên lệnh build/test/lint/typecheck còn TBD' },
    pendingSections: { type: 'array', items: { type: 'string' } },
  },
}
const gate = await agent(
  `Kiểm cổng 2→3, read-only. Trong ${ROOT}/specs/DESIGN.md và ${ROOT}/specs/TECHNICAL.md liệt kê: ` +
  `mọi [DECISION NEEDED] còn treo (kèm section), các dòng build/test/lint/typecheck của bảng §Lệnh chuẩn còn TBD, ` +
  `và section nào trong 9 section bắt buộc còn thiếu hoặc pending. Không sửa file.`,
  { label: 'gate:2-3', phase: 'Design', schema: GATE_SCHEMA, effort: 'low' },
)
const gateBlocked = gate && (gate.decisionsNeeded.length || gate.tbdCommands.length || gate.pendingSections.length)
if (!gate || gateBlocked) {
  // Không sinh backlog trên một DESIGN chưa chốt: mọi task sẽ trace vào quyết định chưa tồn tại.
  log('GATE 2→3 FAIL — dừng trước Backlog. Chủ dự án cần chốt các quyết định rồi chạy /plan --revise và /tasks.')
  return { stopped: 'gate-2-3', srs: ok, merged, gate }
}

const EPIC_SCHEMA = {
  type: 'object',
  required: ['epics'],
  properties: {
    epics: {
      type: 'array',
      items: {
        type: 'object',
        required: ['id', 'title', 'depends', 'scope'],
        properties: {
          id: { type: 'string', description: 'E1..En' },
          title: { type: 'string' },
          depends: { type: 'array', items: { type: 'string' } },
          scope: { type: 'string', description: 'module + DESIGN section + nhóm FR thuộc epic' },
        },
      },
    },
  },
}

phase('Backlog')
const epicPlan = await agent(
  `Suy danh sách epic cho Bầu Cua Team từ ${ROOT}/specs/DESIGN.md và ${ROOT}/specs/FUNCTIONAL.md, ` +
  `theo mục "Epic: suy từ DESIGN" trong ${ROOT}/.claude/skills/tasks/SKILL.md. 6–12 epic, mã E1..En, ` +
  `depends tạo thành DAG. Mọi FR Must phải thuộc đúng một epic. Game engine + ledger đi trước bàn chơi UI. ` +
  `SEC không là epic cuối — rải vào từng epic.`,
  { label: 'epics', phase: 'Backlog', schema: EPIC_SCHEMA },
)
const EPICS = epicPlan?.epics || []
if (!EPICS.length) return { stopped: 'epic-plan-failed', srs: ok, merged }

// Mỗi epic ghi file riêng trong dải ID riêng nên fan out an toàn; BACKLOG.md hợp nhất ở bước cuối
// — barrier hợp lệ vì bảng cần toàn bộ task file.
const epicResults = await parallel(EPICS.map((e, i) => () =>
  agent(
    `Sinh task file cho epic ${e.id} — ${e.title} của Bầu Cua Team, repo ${ROOT}.\n` +
    `Phạm vi epic: ${e.scope}. Phụ thuộc epic: ${JSON.stringify(e.depends)}.\n\n` +
    `ĐỌC: ${ROOT}/.claude/skills/tasks/SKILL.md (định dạng task bắt buộc), specs/FUNCTIONAL.md, specs/DESIGN.md ` +
    `(task phải khớp kiến trúc, không tự chế), specs/NON_FUNCTIONAL.md, specs/TECHNICAL.md (§Lệnh chuẩn, §Golden test).\n\n` +
    `GHI RA: ${ROOT}/tasks/T-NNN.<slug>.md — dải ID của epic này là T-${String(i * 30 + 1).padStart(3, '0')} đến T-${String(i * 30 + 30).padStart(3, '0')}.\n` +
    `Mỗi task implement được CHỈ bằng nội dung file + specs/. Acceptance criteria là lệnh thật từ §Lệnh chuẩn + kết quả mong đợi.\n` +
    `Mỗi task Implements ≥ 1 FR-ID CÓ THẬT. Task chạm luật cược/settlement/tổng kết kèm golden case; chạm betting/ledger kèm ` +
    `test race trên DB thật (cược song song vượt số dư, cùng idempotency key hai lần, lắc trùng); tạo/sửa API host kèm test ` +
    `hai player; chạm realtime kèm test snapshot + polling fallback. Task > 2 ngày thì chia nhỏ.\n\n` +
    `Trả về ĐÚNG một dòng: "${e.id}: <n> tasks, T-xxx..T-yyy, phủ FR: <danh sách>, phủ TC: <danh sách>".`,
    { label: `epic:${e.id}`, phase: 'Backlog' },
  ),
))
const epicLines = EPICS.map((e, i) => epicResults[i] || `${e.id}: FAILED`)
const failedEpics = EPICS.filter((e, i) => !epicResults[i]).map((e) => e.id)
if (failedEpics.length) log(`Epic chưa sinh được task: ${failedEpics.join(', ')}`)

const backlog = await agent(
  `Sinh ${ROOT}/tasks/BACKLOG.md cho Bầu Cua Team theo đúng mẫu trong ${ROOT}/.claude/skills/tasks/SKILL.md.\n\n` +
  `Epic: ${JSON.stringify(EPICS.map((e) => ({ id: e.id, title: e.title, depends: e.depends })))}\n` +
  `Quét mọi ${ROOT}/tasks/T-*.md, đọc blockquote header, sinh bảng "## Task" 7 cột ` +
  `ID | Status | Epic | Priority | Title | Depends | Implements, Status khởi tạo PENDING cho tất cả. ` +
  `GIỮ ĐÚNG format bảng và tập trạng thái PENDING/IN_PROGRESS/DONE/BLOCKED — hook gate-stop và session-start parse đúng format này.\n` +
  `Thêm bảng "## Test case xương sống" TC01..TC10 (theo skill tasks) kèm task phủ; TC không có task phủ ghi rõ là lỗ hổng.\n` +
  `Kết quả các epic: ${JSON.stringify(epicLines)}\n\n` +
  `Trả về: tổng số task, phân bố theo epic, TC chưa được phủ, FR Must chưa có task.`,
  { label: 'backlog', phase: 'Backlog' },
)

return { srs: ok, droppedGroups: dropped, merged, designFindings: designFindings.length, epics: epicLines, failedEpics, backlog }
