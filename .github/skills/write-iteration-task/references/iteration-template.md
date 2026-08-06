# Iteration Task Template

Use sections that fit change. Delete inapplicable placeholders; do not leave TODO markers.

```markdown
# vX.Y Short Change Name

## Document Status

**Proposed**

## Change Type

Feature enhancement | Bug fix | Maintenance

## Target Version

vX.Y

## Created Date

YYYY-MM-DD

## Affected Areas

- Domain / Application / Infrastructure / Preload / Renderer
- Data or settings files, if applicable
- Automated tests
- Manual acceptance tests
- Current authority documents after implementation

---

## 1. 用户场景与动机

Describe the user's current workflow, the concrete friction, and why the requested behavior is useful.
Use plain language before introducing requirements or implementation details.

## 2. 功能目标

State user-visible outcome, trigger, and success condition.

## 3. 范围

### 3.1 Included behavior

Define operation and affected views or flows.

### 3.2 Explicitly unchanged behavior

List coupled existing behavior that must remain unchanged.

## 4. 输入、数据与兼容性

Define syntax, data shape, matching rules, invalid input, ordering, source ownership, migration
need, and read/write behavior. State clock source and injection boundary for date/time behavior.

## 5. 行为规则

Specify normal path, boundaries, invalid input, persistence, error handling, and no-op paths.
Separate parse, filtering, writing, display, and interaction rules.

## 6. 架构与安全边界

Name module responsibilities and required IPC or data-flow constraints. State why no boundary
changes are needed, or flag a Level 2/3 decision before implementation.

## 7. 验收标准

### AC1: Descriptive name

**Given** fixed input and environment  
**When** specific action  
**Then** exact observable result

Add deterministic cases for normal, boundary, malformed, compatible existing data, preservation,
and directly coupled behavior.

## 8. 非目标

- Explicit excluded capability
- Explicit excluded capability

## 9. 验证计划

- Automated: named test file or pure behavior to cover
- Manual: named acceptance test or Windows/Electron scenario

## 10. 实施完成后更新项

1. Mark this document `Implemented` only after Definition of Done.
2. Merge current behavior into `docs/product-spec.md`.
3. Add durable manual regression coverage to `docs/acceptance-test.md`, if applicable.
4. Update `docs/architecture.md` only if responsibilities or data flow change.
5. Update `docs/decisions.md` only for a lasting decision or tradeoff.
6. Append implementation date, observed validation, pending manual checks, and commit if known.
```
