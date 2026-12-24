# SRS — NON_FUNCTIONAL

> Mỗi NFR có metric (con số) + cách đo. Không có cách đo thì chưa phải NFR.

| ID | Yêu cầu | Metric | Cách đo | Priority | Liên quan |
|---|---|---|---|---|---|
| NFR-PERF-001 | <...> | <...> | <...> | <Must> | <FR/R> |
| NFR-REL-001 | <...> | <...> | <...> | <...> | <...> |
| NFR-DATA-001 | <balance = tổng ledger> | <0 lệch> | <query đối soát> | <...> | <R3> |
| NFR-SEC-001 | <...> | <...> | <...> | <...> | <...> |
| NFR-RT-001 | <...> | <...> | <...> | <...> | <...> |
| NFR-A11Y-001 | <...> | <...> | <...> | <...> | <...> |
| NFR-COMPAT-001 | <...> | <...> | <...> | <...> | <...> |
| NFR-OPS-001 | <...> | <...> | <...> | <...> | <...> |

## Ngưỡng cổng chất lượng

| Ngưỡng | Giá trị | Dùng ở |
|---|---|---|
| Coverage line, module lõi (`game`, `betting`, `round`, `ledger`) | <80%> | `/verify` check 3 |
| Coverage line, phần còn lại | <không tính / 60%> | `/verify` check 3 |
