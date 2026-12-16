# CODEMAP (EXTRACTED only, generated locally)

## css/styles.css (198 lines)
- functions: -
- storage keys EXTRACTED: -

## index.html (20 lines)
- functions: -
- storage keys EXTRACTED: -

## js/app.js
- functions: estimateStorageBytes, downloadTextFile, captureFocus, closeSheet, jobCard, shell, vHome, vJobs, setStatus, moveJob, stopTimer, newDraft, vIntake, submitIntake, drawQR, openJobSheet, vPOS, vInventory, vReports, vMore, vPortal, openSearchSheet, openPin, renderPin, doReveal, pinDone, render, initSignature

## js/lock.js
- functions: createLock, hasSubtle, assertSubtle, deviceKey, encryptLock, decryptLock

## js/logic.js
- functions: uid, trackingCode, uniqueTrackingCode, addJobOnce, findOpenWarrantyClaim, makeToken, normalizePhoneEG, daysBetween, forgottenTier, jobTotals, trueProfit, warrantyState, deductStock, restoreJobParts, deliverJob, stripCredentials, stockValue, pbkdf2, hashPin, verifyPin, stripPinSecrets, hasDangerousKeys, validateBackup, waTemplate, waLink, fmtDuration, qrMatrix, paymentBreakdown, techCommissions, rateJob, ratingStats, csvCell, toCsv

## js/seed.js (47 lines)
- functions: seed:6, mk:20
- storage keys EXTRACTED: -

## sw.js (12 lines)
- functions: -
- storage keys EXTRACTED: -

## tests/logic.test.mjs (181 lines)
- functions: qrDecodeCheck:82, version:84, mark:87, take:124
- storage keys EXTRACTED: -

## tests/worst-day.test.mjs (152 lines)
- functions: seed:27
- storage keys EXTRACTED: -


## Demo & Sales Readiness Pass
- **Checklist (`js/logic.js`)**: Standardized all 12 `CHECKLIST` labels to positive healthy-state assertions.
- **Seed (`js/seed.js`)**: Enriched with technician `commissionPct`, Egyptian `payMethod` coverage (`cash`, `instapay`, `wallet`, `card`), pre/post checklists, separate `internalNotes`/`customerNotes`, delivered ratings, 5 recent POS sales, and shop phone/hours.
- **App (`js/app.js`) & SW (`sw.js`)**: Added `exit-portal` + shop `tel:` in `vPortal`, `start-clean` onboarding reset + `#shop-phone`/`#shop-hours` in `vMore`, `دليل صاحب المحل في 60 ثانية` fold, 44px commission inputs, and bumped cache to `salihha-v7`.
- **Docs**: Added `docs/دليل-صاحب-المحل.md` and `docs/قائمة-فحص-الموبايل.md`; synced `README.md` and `الشرح.md`.
