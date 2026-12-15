# Changelog

## Unreleased reliability updates (December 2026)

- Updated `fflate` to 0.8.4 to address known ZIP64 denial-of-service advisories.
- Unified Chess960 layout generation behind the canonical 960-position generator and added exhaustive validation for all indices 0–959.
- Fixed AI quiescence search so a side in check must consider legal evasions, including quiet moves, and checkmate is recognized in tactical search.
- Corrected quiescence handling at the fifty-move boundary, including checkmate precedence.
- Corrected negamax handling so checkmate also takes precedence over a claimable fifty-move draw.

These changes improve dependency hygiene and chess-rule/search correctness. They do not represent a published app-store release or a claim about the engine's Elo rating.
