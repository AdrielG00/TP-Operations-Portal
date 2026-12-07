# Guided Workflow Refinement V2 audit

## Deployed baseline and asset investigation

I audited GitHub Pages under `adrielg00.github.io/TP-Operations-Portal` and used GitHub `main` at `a449ae3de72c646303d61e0d802c0e3477b1ea82` for the candidate. The candidate includes the previously unmerged wording commit `f1721ae`. I edited the current `site/` files. The existing **Deploy Current Portal** workflow remains the review-to-deployment path.

A fresh Chromium session rendered both live workspaces. Both showed **Out of Network Provider Search - Google** and the revised script openings. The browser loaded one copy each of the expected workflow, workspace, VCR, compact-layout and Maps scripts. All ten captured script responses returned HTTP 200 and matched the SHA-256 of their respective files on `main`. GitHub Pages returned `Cache-Control: max-age=600`. That confirms the public URLs served the current V2 files during the audit. It does not establish which URL or cached response a previously affected browser displayed. The public site did reproduce disabled forward tabs, and the previous code gated ERS forward navigation and changed the resume stage of reopened drafts.

The candidate gives the changed JS, CSS and VCR entry points new versioned URLs. The bundle does not alter the deployment workflow or regenerate the site. Browser checks of the candidate used a local HTTP server. Automated tests provided representative ZIP and VIN service responses. The live captures used the public site. Screenshots, captured asset metadata and the browser test log accompany this audit.

## 1. Dashboard and navigation

| Requested behavior | Current behavior on the V2 baseline | Correction implemented | Browser test result |
| --- | --- | --- | --- |
| Two prominent workspace cards. Remove resource search and tool, communication and resource cards. | Dashboard had ERS and Specialty cards only. | Retained dashboard structure. | Passed. Exactly two cards and no search. |
| Consistent sidebar, active workspace highlighting, no duplicate links or empty categories. | Dashboard and both workspaces shared four populated groups and 16 destinations. | Retained navigation and refreshed shared style URL. | Passed. Compared all labels and active-page markers across all three pages. |
| Remove Specialty Unit VCR, Quote Builder and Post-approval Step 2 from primary navigation, and remove bottom resource sections. | Guided pages already excluded those links and sections. | Retained sidebar and standalone Post-approval route. | Passed primary sidebar inventory and direct resource navigation. Post-approval form actions were outside the exercised scenarios. |
| Preserve standalone tools, communications and resources in the specified groups. | Links resolved; standalone calculator lacked the automatic ARS state rate and additional labor. | Restored automatic state-rate selection using the existing table and the shared labor calculator. | Passed link navigation, ERS and Specialty estimates, state-rate selection, labor change, accident tool and disclaimer generation. Legacy resource pages were checked for navigation, with no claim that every legacy form action was exercised. |

## 2. VCR improvements

| Requested behavior | Current behavior on the V2 baseline | Correction implemented | Browser test result |
| --- | --- | --- | --- |
| Keep both VCRs permanently open on intake. Put Next directly after VCR and remove manual pricing/source controls. | VCRs were open and the independent calculator was linked, but later tabs were disabled until reached. | Preserved open intake and removed forward stage restrictions. | Passed free stage navigation from a blank ERS and Specialty move, with return to intake and no calculator controls in guided intake. |
| Remove redundant damage attestation, its reset message and provisional state caused solely by it. | Visible attestation was already gone, but stale checkbox-era code remained and ERS could still ask again after coverage or quote edits. | Kept verification based on reported condition. Separated equipment confirmation from coverage and other approvals. Reuse completed equipment exception review when the vendor's actual equipment matches it. | Passed standard LD VCR without the old checkbox, unknown brake status remains unresolved, and confirmed equipment survives unchanged navigation and draft reopening. |
| Preserve condition, compatibility and material safety, including motorhome axle count. | Unknown status blocked verified VCR, and motorhome axle count required verification. | Kept these checks and retained material carrier warnings. | Passed unknown brake warning, verified axle count, and verification reset on changed axle count. |
| Tow and Split Tow only. | Guided service choices were already limited. | Retained native service options and legacy standalone tools. | Passed rendered guided service selection. |
| LD defaults to Flatbed Tow Truck, with genuine exceptions only. | Default was flatbed, but any reviewed equipment string could override it. | An alternate LD recommendation needs the reason the flatbed is incompatible and the existing equipment review. | Standard LD flatbed passed in VCR, sourcing and quote. Passed the documented LD alternate-equipment scenario, including rejection of a contradictory vendor quote and reuse of an existing review for matching equipment. |

## 3. VCR notes and Carrier Requirements

| Requested behavior | Current behavior on the V2 baseline | Correction implemented | Browser test result |
| --- | --- | --- | --- |
| One Carrier Requirements section; remove duplicate advisories and counters. | Native output had one section but used broad warning filters and inconsistent condition labels. | Included the wording follow-up. Replaced broad dismissal of warnings with narrower deduplication and concise carrier-compatibility language for technical details. | Passed rendered motorhome note headings, axle label, and absence of duplicate advisory labels. Representative test, not exhaustive across every configuration. |
| Include applicable condition, dimensions, axles, rolling, hitch, brakes, suspension, damage, access and equipment. | Applicable fields existed, with some raw labels and repeated equipment information. | Normalized labels and consolidated the carrier handoff. Retained equipment, dimension, site access and unresolved compatibility details. | Passed LD and motorhome examples, boat details, and travel trailer VIN-derived hitch and length. |
| Keep internal pricing out of carrier-facing materials. | Internal VCR and carrier details were already separated in the call view. | Verified the split remains. Only the offer appears in the spoken script. | Passed clipboard comparison, and carrier details contain no TPG or internal pricing heading. |

## 4. Vendor sourcing

| Requested behavior | Current behavior on the V2 baseline | Correction implemented | Browser test result |
| --- | --- | --- | --- |
| Compact automatically visible ERS and Specialty scripts with specified wording. | Public V2 rendered the compact script with the revised opening. ERS and Specialty used different copy button labels. | Included the wording commit, unified **Copy call script**, and issued fresh asset URLs. | Passed exact rendered and clipboard text comparisons for both departments. |
| Call a rate preapproved only when appropriate. Separate warnings and carrier details. | Specialty required agent confirmation of preapproval. ERS used verification status to choose wording. | Retained the conditional rate language; ERS treats a provisional rate as an estimate. | Passed Specialty confirmed and unconfirmed script variants, plus visible unknown-safety warning outside the script. |
| Exact Google search title and both ZIP buttons, automatic category and Specialty priority vendors. | Live title already matched. Loaded vendor-sourcing assets matched main. | Retained feature and versioned its resource URL. | Passed exact title, absence of the old title on the candidate, two ZIP search URLs, and Specialty priority vendor rates near a fixture ZIP. |
| ERS vendor cost, ETA and actual equipment only. | No name field on the live V2 workflow, but incomplete or out-of-authority quote blocked navigation. | Kept the three fields and made missing quote or approval an authorization issue on the dispatch screen. | Passed free navigation with missing quote, no vendor name input, draft disclaimer copy disabled, and external approval required above TPG + $200. |

## 5. ERS coverage and OOP

| Requested behavior | Current behavior on the V2 baseline | Correction implemented | Browser test result |
| --- | --- | --- | --- |
| OOP summary uses VQ, TP Profit, applicable Coverage, CC Fee 3.5% and Total OOP. Same terms in financial notes. | V2 used the compact financial summary and copied it to notes. | Retained shared summary formatting. Separate authorization checklist references any missing payment or approval. | Passed exact dollar coverage example, including $10.00 base plus $0.35 fee, and no extra finance breakdown for sufficient coverage. |
| Show only the exact no-OOP message when covered, no mileage overage, or Team Lead approves reduced profit. | V2 displayed the message, but stage transitions were tied to readiness and relevant or unrelated edits could reset confirmations together. | Retained calculation and ensured the dispatch tab remains available for drafts. Separate equipment, pricing, finance and payment changes invalidate only related confirmations. | Passed full, sufficient dollar, 100-mile, 200-mile and reduced-profit cases. No zero-dollar payment checkbox. |
| Remove client name, duplicate coverage confirmation and generic locks. Retain equipment, applicable external approval and payment. | Name, coverage checkbox and generic locked banner were gone, but navigation was blocked and equipment was reset by coverage edits. | Kept one appropriate-equipment confirmation when needed. Boat transport reuses the equipment entered during sourcing and asks for loaded dimensions and the handling plan. Added a draft disclaimer, linked authorization requirements and gated authorized copy separately. | Passed direct navigation, missing approval/payment checklist, disabled copy before payment, and enabled copy after authorization. |
| Keep existing pricing, approval thresholds, additional labor and CX Declined OOP. | Shared engines and declined OOP guidance existed. | Preserved formula and rate tables. Fixed labor checkbox event ordering so form re-render does not erase a selection. | Passed OOP and payment scenarios, reduced-profit approval invalidation, declined-OOP guidance and standalone labor update. |

## 6. ERS dispatch disclaimer

| Requested behavior | Current behavior on the V2 baseline | Correction implemented | Browser test result |
| --- | --- | --- | --- |
| No standalone link or generic approvals statement in guided dispatch. Five exact operational reminders under the disclaimer and copy. | Existing V2 contained the revised reminders and omitted the link and generic statement. | Retained reminder copy and put the actionable authorization checklist above the disclaimer. | Passed five rendered reminders, no guided disclaimer link, and reminder text absent from clipboard. |
| Keep vendor wording, rate, ETA, ZIP-derived locations and total loaded mileage. | Existing V2 generated the approved disclaimer only after all requirements, through a locked stage. | Keep exact vendor wording. Show a labeled draft when enough information is entered and enable authorized copy after applicable requirements. | Passed rendered preview and exact clipboard match, including rate, both locations, ETA and mileage. |

## 7–10. Specialty quote

| Requested behavior | Current behavior on the V2 baseline | Correction implemented | Browser test result |
| --- | --- | --- | --- |
| Automatic informational NPA rate, no client dropdown, conditional red warning, no change to standard pricing. | V2 already used an informational panel and the requested warning. | Retained rate table and conditional display, with the wording follow-up and new asset versions. | Passed no dropdown, automatic MD and HD at 28 and 30 ft, exact overage warning and ordinary pricing availability. |
| Rename fallback to CDC Quote (No bites yet), clearly state no carrier secured and preserve bidding and pricing. | V2 already had revised option and internal notes, with bidding and lead controls. | Retained and ensured agents can inspect client quote without first passing sourcing checks. | Passed rendered option, internal text, $1,400 example and required approval for copy. |
| Pullable trailer contingency. Wheel-lift driveline wording only when appropriate; carrier confirms method. | V2 generated conditional wording for matching transport type. | Retained cases and wording while preserving actual equipment values on reopen. | Passed pullable trailer and wheel-lift text, vehicle-specific carrier confirmation, and suppression after selecting flatbed. |
| Profitability shows Client Quote, TP Profit, Vendor Name, VQ and TP Profit Margin. Backup figures only when qualified. | V2 used the five summary fields, keeping optional backup figures conditional. | Retained calculations and avoided erasing applicable backup evidence on an unchanged reopened draft. | Passed five metrics, positive qualifying backup data, and hidden backup figures when unqualified. |
| Keep both templates and end at Client Quote / Hold without Specialty coverage, OOP or dispatch. | V2 ended at Client Quote but the stage button was disabled until reached. | Client Quote is accessible at any time. Its validation governs copy, independently of navigation. | Passed direct opening of Client Quote, quote clipboard, Hold note, and a separate dated Specialty disclaimer. |

## 11. Regression protection

| Requested behavior | Current behavior on the V2 baseline | Correction implemented | Browser test result |
| --- | --- | --- | --- |
| Move-number autosaving, saved moves, VIN decoding/autofill, ZIP locations and loaded mileage. | Baseline saved entered data but sent reopened ERS dispatch drafts to sourcing or coverage depending on approval. | Restore the saved stage. Preserve the same equipment confirmation if its inputs match. Continue to exclude external approvals and payment from restored authorization. | Passed autosave, reload to saved stage, legacy record migration, deletion, ZIP restoration, native and boat data, VIN and 28-ft Ball hitch autofill. |
| Preserve engines, rates, accident response, SOPs and standalone links. | Current deploy uses `site/`; original regeneration workflow remains in the repository. | Preserved TPG, profit, boat, travel trailer, NPA and priority vendor rate logic. Updated labor event handling only. Reviewed current accident integration and resource navigation. | Passed known ERS and Specialty pricing examples, boat handoff, adjusted labor result and all sidebar destinations. |
| Scope approval and payment invalidation to material changes. | V2 reset confirmations as one group in ERS and could clear Specialty approvals when PO or backup reason changed. | Separate ERS compatibility, quote approval, finance and payment scopes; preserve draft information and only require appropriate fresh evidence. Specialty limits invalidation to relevant data. | Passed over-TPG approval invalidation, reduced-profit invalidation, return to same stage, preserved equipment and fresh payment/approval after reopening. |

## 12. Delivery and evidence

| Requested behavior | Current behavior on the V2 baseline | Correction implemented | Browser test result |
| --- | --- | --- | --- |
| Separate branch, consolidated bundle and reviewed deployment. | Original V2 is merged. The prior wording-only commit was local. | Branch `guided-workflow-v2-consolidated` includes both the wording commit and all audit corrections, based on current `main`. | JavaScript syntax, whitespace, local asset and Chromium checks accompany this audit. No deployment workflow was triggered. |

Screenshot evidence names include `live-ers-sourcing.png`, `live-specialty-sourcing.png`, `candidate-ers-sourcing.png`, `candidate-ers-dispatch-draft.png`, `candidate-ers-dispatch-authorized.png`, `candidate-specialty-sourcing.png` and `candidate-specialty-client-quote.png`.
