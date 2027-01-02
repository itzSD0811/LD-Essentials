#target photoshop

/*
    AutoPrint.jsx
    Photoshop 2022
    Single-Roll Corner-Clustered Packing System (12-inch or 24-inch @ 300 PPI)

    - All open tabs visible via Prev/Next pagination (no hidden 8-tab cap!)
    - All checked tabs pack into ONE roll document (no separate per-laminate pages)
    - Laminate categories (Glossy, Glitter, Matte) clustered into distinct corners
    - Converts output to sRGB IEC61966-2.1 and embeds profile
    - Auto-calculate height OR keep max height (12" -> 18", 24" -> 120")
    - Height overflow recommends which tabs/copies to uncheck and offers auto-retry
*/

app.bringToFront();

(function () {

    var DEFAULT_ROLL_INCHES = 24;
    var PPI = 300;
    var TABS_PER_PAGE = 8;

    var ROLL_SPECS = {
        12: { inches: 12, maxHeightInches: 18 },
        24: { inches: 24, maxHeightInches: 120 }
    };

    var FINISH_ORDER = [
        { key: "glossy",  label: "Glossy Laminate",  tag: "Glossy" },
        { key: "glitter", label: "Glitter Laminate", tag: "Glitter" },
        { key: "matte",   label: "Matte Laminate",   tag: "Matte" }
    ];

    var oldUnits = app.preferences.rulerUnits;
    app.preferences.rulerUnits = Units.PIXELS;

    function px(value) {
        return value.as("px");
    }

    function sanitizeName(name) {
        return String(name).replace(/[\\\/:*?"<>|]/g, "_");
    }

    function intersects(a, b) {
        return !(
            a.x >= b.x + b.w ||
            a.x + a.w <= b.x ||
            a.y >= b.y + b.h ||
            a.y + a.h <= b.y
        );
    }

    function contains(a, b) {
        return (
            b.x >= a.x &&
            b.y >= a.y &&
            b.x + b.w <= a.x + a.w &&
            b.y + b.h <= a.y + a.h
        );
    }

    function splitFreeRect(free, used) {
        var result = [];

        for (var i = 0; i < free.length; i++) {
            var f = free[i];

            if (!intersects(f, used)) {
                result.push(f);
                continue;
            }

            if (used.x > f.x) {
                result.push({ x: f.x, y: f.y, w: used.x - f.x, h: f.h });
            }
            if (used.x + used.w < f.x + f.w) {
                result.push({ x: used.x + used.w, y: f.y, w: f.x + f.w - (used.x + used.w), h: f.h });
            }
            if (used.y > f.y) {
                result.push({ x: f.x, y: f.y, w: f.w, h: used.y - f.y });
            }
            if (used.y + used.h < f.y + f.h) {
                result.push({ x: f.x, y: used.y + used.h, w: f.w, h: f.y + f.h - (used.y + used.h) });
            }
        }

        var cleaned = [];
        for (var a = 0; a < result.length; a++) {
            if (result[a].w <= 0 || result[a].h <= 0) continue;
            var discard = false;
            for (var b = 0; b < result.length; b++) {
                if (a != b && contains(result[b], result[a])) {
                    discard = true;
                    break;
                }
            }
            if (!discard) cleaned.push(result[a]);
        }

        return cleaned;
    }

    function packCluster(items, height, rollWidth, mode, anchor) {
        var free = [{ x: 0, y: 0, w: rollWidth, h: height }];
        var placements = [];

        for (var i = 0; i < items.length; i++) {
            var item = items[i];
            var best = null;
            var bestScore = Infinity;

            for (var j = 0; j < free.length; j++) {
                var f = free[j];

                for (var r = 0; r < 2; r++) {
                    var w = r ? item.h : item.w;
                    var h = r ? item.w : item.h;

                    if (w > f.w || h > f.h) continue;

                    var pxPos, pyPos;
                    if (anchor === "bottomRight") {
                        pxPos = f.x + f.w - w;
                        pyPos = f.y + f.h - h;
                    } else if (anchor === "bottomLeft") {
                        pxPos = f.x;
                        pyPos = f.y + f.h - h;
                    } else {
                        pxPos = f.x;
                        pyPos = f.y;
                    }

                    var shortSide = Math.min(f.w - w, f.h - h);
                    var longSide = Math.max(f.w - w, f.h - h);
                    var areaWaste = (f.w * f.h) - (w * h);

                    var cornerDist;
                    if (anchor === "bottomRight") {
                        cornerDist = (height - (pyPos + h)) * 10 + (rollWidth - (pxPos + w));
                    } else if (anchor === "bottomLeft") {
                        cornerDist = (height - (pyPos + h)) * 10 + pxPos;
                    } else {
                        cornerDist = pyPos * 10 + pxPos;
                    }

                    var score;
                    if (mode === "baf") {
                        score = areaWaste * 1000 + cornerDist;
                    } else {
                        score = shortSide * 100000 + longSide * 100 + cornerDist;
                    }

                    if (score < bestScore) {
                        bestScore = score;
                        best = {
                            x: pxPos,
                            y: pyPos,
                            w: w,
                            h: h,
                            rotated: r == 1,
                            item: item
                        };
                    }
                }
            }

            if (!best) return null;
            placements.push(best);
            free = splitFreeRect(free, best);
        }

        return placements;
    }

    function sortItems(items, strategy) {
        var copy = items.slice(0);
        copy.sort(function (a, b) {
            if (strategy === "area") return (b.w * b.h) - (a.w * a.h);
            if (strategy === "maxSide") return Math.max(b.w, b.h) - Math.max(a.w, a.h);
            if (strategy === "height") return b.h - a.h;
            if (strategy === "perimeter") return (b.w + b.h) - (a.w + a.h);
            return (b.w * b.h) - (a.w * a.h);
        });
        return copy;
    }

    function overlapsAny(rect, placed) {
        for (var i = 0; i < placed.length; i++) {
            if (intersects(rect, placed[i])) return true;
        }
        return false;
    }

    function computeBoundsHeight(placements) {
        var maxY = 0;
        for (var i = 0; i < placements.length; i++) {
            maxY = Math.max(maxY, placements[i].y + placements[i].h);
        }
        return Math.max(1, maxY);
    }

    function packSingleRollClustered(buckets, rollWidth, maxHeightPx, autoCalculateHeight) {
        var strategies = ["area", "maxSide", "height", "perimeter"];
        var modes = ["bssf", "baf"];

        var glossyItems = buckets.glossy || [];
        var glitterItems = buckets.glitter || [];
        var matteItems = buckets.matte || [];

        function tryHeight(targetH) {
            for (var s = 0; s < strategies.length; s++) {
                var strat = strategies[s];
                for (var m = 0; m < modes.length; m++) {
                    var mode = modes[m];
                    var placed = [];
                    var ok = true;

                    if (glitterItems.length > 0) {
                        var gSorted = sortItems(glitterItems, strat);
                        var gPlace = packCluster(gSorted, targetH, rollWidth, mode, "bottomRight");
                        if (!gPlace) { ok = false; }
                        else {
                            for (var i = 0; i < gPlace.length; i++) placed.push(gPlace[i]);
                        }
                    }

                    if (ok && matteItems.length > 0) {
                        var mSorted = sortItems(matteItems, strat);
                        var mPlace = packCluster(mSorted, targetH, rollWidth, mode, "bottomLeft");
                        if (!mPlace) { ok = false; }
                        else {
                            for (var i = 0; i < mPlace.length; i++) {
                                if (overlapsAny(mPlace[i], placed)) { ok = false; break; }
                                placed.push(mPlace[i]);
                            }
                        }
                    }

                    if (ok && glossyItems.length > 0) {
                        var glSorted = sortItems(glossyItems, strat);
                        var free = [{ x: 0, y: 0, w: rollWidth, h: targetH }];
                        for (var p = 0; p < placed.length; p++) {
                            free = splitFreeRect(free, placed[p]);
                        }

                        for (var i = 0; i < glSorted.length; i++) {
                            var item = glSorted[i];
                            var best = null;
                            var bestScore = Infinity;

                            for (var j = 0; j < free.length; j++) {
                                var f = free[j];
                                for (var r = 0; r < 2; r++) {
                                    var w = r ? item.h : item.w;
                                    var h = r ? item.w : item.h;
                                    if (w > f.w || h > f.h) continue;

                                    var candidateRect = { x: f.x, y: f.y, w: w, h: h };
                                    if (overlapsAny(candidateRect, placed)) continue;

                                    var shortSide = Math.min(f.w - w, f.h - h);
                                    var longSide = Math.max(f.w - w, f.h - h);
                                    var score = shortSide * 100000 + longSide * 100 + (f.y + h) * 10 + f.x;
                                    if (score < bestScore) {
                                        bestScore = score;
                                        best = { x: f.x, y: f.y, w: w, h: h, rotated: r == 1, item: item };
                                    }
                                }
                            }

                            if (!best) { ok = false; break; }
                            placed.push(best);
                            free = splitFreeRect(free, best);
                        }
                    }

                    if (ok) return placed;
                }
            }
            return null;
        }

        var fitsMax = tryHeight(maxHeightPx);
        if (!fitsMax) return null;

        if (!autoCalculateHeight) {
            return { layout: fitsMax, heightPx: maxHeightPx };
        }

        var totalArea = 0;
        var all = glossyItems.concat(glitterItems).concat(matteItems);
        for (var i = 0; i < all.length; i++) totalArea += all[i].w * all[i].h;

        var low = Math.max(1, Math.floor(totalArea / rollWidth));
        var high = Math.min(maxHeightPx, computeBoundsHeight(fitsMax));
        var bestLayout = fitsMax;
        var bestH = high;

        while (low <= high) {
            var mid = Math.floor((low + high) / 2);
            var candidate = tryHeight(mid);
            if (candidate) {
                var actualH = computeBoundsHeight(candidate);
                if (actualH <= maxHeightPx && actualH < bestH) {
                    bestH = actualH;
                    bestLayout = candidate;
                }
                high = actualH - 1;
            } else {
                low = mid + 1;
            }
        }

        return { layout: bestLayout, heightPx: bestH };
    }

    function recommendTabsToUncheck(buckets, rollWidth, maxHeightPx, autoCalculateHeight) {
        var keys = ["glossy", "glitter", "matte"];
        var simBuckets = { glossy: [], glitter: [], matte: [] };
        var removedTabs = [];
        var removedCopies = [];

        for (var k = 0; k < keys.length; k++) {
            var key = keys[k];
            var arr = buckets[key] || [];
            for (var i = 0; i < arr.length; i++) {
                simBuckets[key].push({
                    ref: arr[i],
                    key: key,
                    doc: arr[i].doc,
                    qty: arr[i].qty,
                    w: Math.round(arr[i].doc.width.as("px")),
                    h: Math.round(arr[i].doc.height.as("px"))
                });
            }
        }

        function currentBuckets() {
            var out = { glossy: [], glitter: [], matte: [] };
            for (var k = 0; k < keys.length; k++) {
                var key = keys[k];
                for (var i = 0; i < simBuckets[key].length; i++) {
                    var s = simBuckets[key][i];
                    for (var q = 0; q < s.qty; q++) {
                        out[key].push({ doc: s.doc, w: s.w, h: s.h, name: s.doc.name, finishTag: FINISH_ORDER[k].tag });
                    }
                }
            }
            return out;
        }

        var guard = 0;
        while (guard++ < 200) {
            var cur = currentBuckets();
            var total = cur.glossy.length + cur.glitter.length + cur.matte.length;
            if (total === 0) return null;

            if (packSingleRollClustered(cur, rollWidth, maxHeightPx, autoCalculateHeight)) {
                return { simBuckets: simBuckets, removedTabs: removedTabs, removedCopies: removedCopies };
            }

            var best = null;
            var bestImpact = -1;
            for (var k = 0; k < keys.length; k++) {
                var key = keys[k];
                for (var i = 0; i < simBuckets[key].length; i++) {
                    var s = simBuckets[key][i];
                    if (s.qty <= 0) continue;
                    var impact = s.w * s.h;
                    if (impact > bestImpact) {
                        bestImpact = impact;
                        best = s;
                    }
                }
            }
            if (!best) return null;

            if (best.qty > 1) {
                best.qty -= 1;
                removedCopies.push(best.doc.name + " (1 copy)");
            } else {
                best.qty = 0;
                removedTabs.push(best.ref);
            }
        }
        return null;
    }

    function formatEntryRow(entry) {
        return entry.doc.name + "  [" + entry.qty + "x]  (" +
            entry.doc.width.as("in").toFixed(2) + "\" x " +
            entry.doc.height.as("in").toFixed(2) + "\")";
    }

    function showMainDialog() {
        var win = new Window("dialog", "AutoPrint - Single Roll Corner Clustering");
        win.orientation = "column";
        win.alignChildren = ["fill", "top"];
        win.spacing = 8;
        win.margins = 12;

        var rollPanel = win.add("panel", undefined, "Roll Size & Height Mode (@ 300 PPI)");
        rollPanel.orientation = "column";
        rollPanel.alignChildren = ["left", "center"];
        rollPanel.margins = 8;
        rollPanel.spacing = 6;

        var rbRow = rollPanel.add("group");
        rbRow.orientation = "row";
        rbRow.spacing = 18;

        var rb12 = rbRow.add("radiobutton", undefined, "12 inch (Max height: 18 in)");
        var rb24 = rbRow.add("radiobutton", undefined, "24 inch (Max height: 120 in)");
        rb12.value = (DEFAULT_ROLL_INCHES === 12);
        rb24.value = (DEFAULT_ROLL_INCHES !== 12);

        var cbAutoHeight = rollPanel.add("checkbox", undefined, "Auto-calculate height (uncheck to keep max height: 18\" for 12\" roll, 120\" for 24\" roll)");
        cbAutoHeight.value = true;

        var allEntries = [];
        for (var i = 0; i < app.documents.length; i++) {
            allEntries.push({ doc: app.documents[i], checked: true, qty: 1, bucket: "glossy" });
        }

        var topPanel = win.add("panel", undefined, "1. Select Open Tabs & Set Copies (" + allEntries.length + " open)");
        topPanel.orientation = "column";
        topPanel.alignChildren = ["fill", "top"];
        topPanel.margins = 8;
        topPanel.spacing = 5;

        var topBtnRow = topPanel.add("group");
        topBtnRow.orientation = "row";
        topBtnRow.alignChildren = ["left", "center"];
        topBtnRow.spacing = 8;
        var btnSelectAll = topBtnRow.add("button", undefined, "Select All");
        var btnDeselectAll = topBtnRow.add("button", undefined, "Deselect All");

        var btnPrev = topBtnRow.add("button", undefined, "< Prev");
        var lblPage = topBtnRow.add("statictext", undefined, "Page 1/1");
        lblPage.preferredSize.width = 120;
        var btnNext = topBtnRow.add("button", undefined, "Next >");

        var listContainer = topPanel.add("group");
        listContainer.orientation = "column";
        listContainer.alignChildren = ["fill", "top"];
        listContainer.spacing = 3;

        var listBoxes = {};
        var sectionNames = ["glossy", "glitter", "matte"];
        var sectionTitles = [
            "Glossy (Main / Top-Left)",
            "Glitter (Bottom-Right Corner)",
            "Matte (Bottom-Left Corner)"
        ];

        function rebuildCards() {
            for (var s = 0; s < sectionNames.length; s++) {
                var key = sectionNames[s];
                var lb = listBoxes[key];
                lb.removeAll();
                for (var k = 0; k < allEntries.length; k++) {
                    var e = allEntries[k];
                    if (e.checked && e.bucket === key) {
                        var item = lb.add("item", formatEntryRow(e));
                        item.entry = e;
                    }
                }
            }
        }

        function sanitizeQty(val) {
            var q = parseInt(val, 10);
            if (isNaN(q) || q < 1) return 1;
            if (q > 99) return 99;
            return q;
        }

        var totalPages = Math.max(1, Math.ceil(allEntries.length / TABS_PER_PAGE));
        var currentPage = 0;
        var slotRows = [];

        for (var r = 0; r < TABS_PER_PAGE; r++) {
            var row = listContainer.add("group");
            row.orientation = "row";
            row.alignChildren = ["left", "center"];
            row.spacing = 8;

            var cb = row.add("checkbox", undefined, "");
            cb.preferredSize.width = 430;

            var qtyBox = row.add("edittext", undefined, "1");
            qtyBox.characters = 4;

            slotRows.push({ row: row, cb: cb, qtyBox: qtyBox, entry: null });
        }

        function renderPage(pageIdx) {
            currentPage = Math.max(0, Math.min(pageIdx, totalPages - 1));
            var start = currentPage * TABS_PER_PAGE;

            for (var r = 0; r < TABS_PER_PAGE; r++) {
                var slot = slotRows[r];
                var entryIdx = start + r;

                if (entryIdx < allEntries.length) {
                    var entry = allEntries[entryIdx];
                    slot.entry = entry;
                    slot.row.visible = true;
                    slot.cb.text = entry.doc.name + "  (" +
                        entry.doc.width.as("in").toFixed(2) + "\" x " +
                        entry.doc.height.as("in").toFixed(2) + "\")";
                    slot.cb.value = entry.checked;
                    slot.qtyBox.text = String(entry.qty);

                    slot.cb.onClick = (function (e, cbox) {
                        return function () {
                            e.checked = cbox.value;
                            rebuildCards();
                        };
                    })(entry, slot.cb);

                    slot.qtyBox.onChange = (function (e, qbox) {
                        return function () {
                            var q = sanitizeQty(qbox.text);
                            qbox.text = String(q);
                            e.qty = q;
                            rebuildCards();
                        };
                    })(entry, slot.qtyBox);
                } else {
                    slot.entry = null;
                    slot.row.visible = false;
                }
            }

            var end = Math.min(allEntries.length, start + TABS_PER_PAGE);
            lblPage.text = "Page " + (currentPage + 1) + "/" + totalPages +
                " (" + (allEntries.length ? (start + 1) + "-" + end : "0") + " of " + allEntries.length + ")";
            btnPrev.enabled = currentPage > 0;
            btnNext.enabled = currentPage < totalPages - 1;
        }

        btnPrev.onClick = function () { renderPage(currentPage - 1); };
        btnNext.onClick = function () { renderPage(currentPage + 1); };

        btnSelectAll.onClick = function () {
            for (var i = 0; i < allEntries.length; i++) allEntries[i].checked = true;
            renderPage(currentPage);
            rebuildCards();
        };
        btnDeselectAll.onClick = function () {
            for (var i = 0; i < allEntries.length; i++) allEntries[i].checked = false;
            renderPage(currentPage);
            rebuildCards();
        };

        var bottomPanel = win.add("panel", undefined, "2. Laminate Corner Clusters (Single Roll)");
        bottomPanel.orientation = "column";
        bottomPanel.alignChildren = ["fill", "top"];
        bottomPanel.margins = 8;
        bottomPanel.spacing = 5;

        var cols = bottomPanel.add("group");
        cols.orientation = "row";
        cols.alignChildren = ["fill", "fill"];
        cols.spacing = 10;

        function moveSelected(fromKey, toKey) {
            if (fromKey === toKey) return;
            var lb = listBoxes[fromKey];
            var moved = false;
            for (var i = 0; i < lb.items.length; i++) {
                if (lb.items[i].selected) { lb.items[i].entry.bucket = toKey; moved = true; }
            }
            if (moved) rebuildCards();
        }

        for (var s = 0; s < 3; s++) {
            var key = sectionNames[s];
            var p = cols.add("panel", undefined, sectionTitles[s]);
            p.orientation = "column";
            p.alignChildren = ["fill", "fill"];
            p.margins = 7;
            p.spacing = 5;

            var lb = p.add("listbox", undefined, [], { multiselect: true });
            lb.preferredSize = [270, 150];
            listBoxes[key] = lb;

            var moveRow = p.add("group");
            moveRow.orientation = "row";
            moveRow.spacing = 4;

            if (key !== "glossy") {
                var bGlossy = moveRow.add("button", undefined, "-> Glossy");
                bGlossy.bucketKey = key;
                bGlossy.onClick = function () { moveSelected(this.bucketKey, "glossy"); };
            }
            if (key !== "glitter") {
                var bGlitter = moveRow.add("button", undefined, "-> Glitter");
                bGlitter.bucketKey = key;
                bGlitter.onClick = function () { moveSelected(this.bucketKey, "glitter"); };
            }
            if (key !== "matte") {
                var bMatte = moveRow.add("button", undefined, "-> Matte");
                bMatte.bucketKey = key;
                bMatte.onClick = function () { moveSelected(this.bucketKey, "matte"); };
            }
        }

        renderPage(0);
        rebuildCards();

        var optRow = win.add("group");
        optRow.orientation = "row";
        optRow.spacing = 14;
        var cbSkipBadPpi = optRow.add("checkbox", undefined, "Skip non-300 PPI tabs");
        var cbCloseSources = optRow.add("checkbox", undefined, "Close source tabs after save");

        var actionRow = win.add("group");
        actionRow.orientation = "row";
        actionRow.alignment = ["right", "center"];
        var btnCancel = actionRow.add("button", undefined, "Cancel", { name: "cancel" });
        var btnRun = actionRow.add("button", undefined, "Pack Single Roll", { name: "ok" });

        if (win.show() != 1) return null;

        var rollInches = rb12.value ? 12 : 24;
        var spec = ROLL_SPECS[rollInches];

        var buckets = { glossy: [], glitter: [], matte: [] };
        for (var i = 0; i < allEntries.length; i++) {
            var e = allEntries[i];
            if (e.checked) buckets[e.bucket].push({ doc: e.doc, qty: sanitizeQty(e.qty), checked: true });
        }

        return {
            rollInches: spec.inches,
            rollWidth: spec.inches * PPI,
            maxHeightInches: spec.maxHeightInches,
            maxHeightPx: spec.maxHeightInches * PPI,
            autoCalculateHeight: cbAutoHeight.value,
            buckets: buckets,
            skipBadPpi: cbSkipBadPpi.value,
            closeSources: cbCloseSources.value
        };
    }

    function expandBuckets(buckets, config, warnings, validDocs) {
        var out = { glossy: [], glitter: [], matte: [] };
        var keys = ["glossy", "glitter", "matte"];

        for (var k = 0; k < keys.length; k++) {
            var key = keys[k];
            var tag = FINISH_ORDER[k].tag;
            var arr = buckets[key] || [];

            for (var i = 0; i < arr.length; i++) {
                var e = arr[i];
                var d = e.doc;
                if (e.qty <= 0) continue;

                if (d.width.as("px") > config.rollWidth) {
                    alert("Document exceeds " + config.rollInches + "-inch roll width:\n" + d.name);
                    return null;
                }

                if (Math.abs(d.resolution - PPI) > 0.01) {
                    if (config.skipBadPpi) {
                        warnings.push("Skipped (not 300 PPI): " + d.name);
                        continue;
                    } else {
                        alert("Incorrect resolution:\n" + d.name + "\nExpected: 300 PPI");
                        return null;
                    }
                }

                var w = Math.round(d.width.as("px"));
                var h = Math.round(d.height.as("px"));
                validDocs.push(d);

                for (var q = 0; q < e.qty; q++) {
                    out[key].push({ doc: d, w: w, h: h, name: d.name, finishTag: tag });
                }
            }
        }
        return out;
    }

    try {
        if (app.documents.length < 1) {
            alert("No open Photoshop documents found.");
            return;
        }

        var config = showMainDialog();
        if (!config) return;

        var validDocs = [];
        var warnings = [];
        var expanded = expandBuckets(config.buckets, config, warnings, validDocs);
        if (!expanded) return;

        var totalItems = expanded.glossy.length + expanded.glitter.length + expanded.matte.length;
        if (totalItems < 1) {
            alert("Nothing to pack.");
            return;
        }

        var packed = packSingleRollClustered(expanded, config.rollWidth, config.maxHeightPx, config.autoCalculateHeight);

        if (!packed) {
            var rec = recommendTabsToUncheck(config.buckets, config.rollWidth, config.maxHeightPx, config.autoCalculateHeight);
            var msg = "Error: Maximum height exceeded (" + config.rollInches + "\" × " + config.maxHeightInches + "\")!\n\n";
            if (rec && (rec.removedTabs.length > 0 || rec.removedCopies.length > 0)) {
                msg += "Recommended to uncheck / reduce:\n";
                for (var t = 0; t < rec.removedTabs.length; t++) msg += "  • Uncheck: " + rec.removedTabs[t].doc.name + "\n";
                for (var c = 0; c < rec.removedCopies.length; c++) msg += "  • Reduce: " + rec.removedCopies[c] + "\n";
                msg += "\nClick YES to auto-apply and retry.";
                if (confirm(msg)) {
                    var keys = ["glossy", "glitter", "matte"];
                    for (var k = 0; k < keys.length; k++) {
                        var key = keys[k];
                        config.buckets[key] = [];
                        for (var i = 0; i < rec.simBuckets[key].length; i++) {
                            var s = rec.simBuckets[key][i];
                            if (s.qty > 0) {
                                s.ref.qty = s.qty;
                                config.buckets[key].push(s.ref);
                            }
                        }
                    }
                    validDocs = [];
                    warnings = [];
                    expanded = expandBuckets(config.buckets, config, warnings, validDocs);
                    if (!expanded) return;
                    packed = packSingleRollClustered(expanded, config.rollWidth, config.maxHeightPx, config.autoCalculateHeight);
                }
            }
            if (!packed) {
                alert("Selected items cannot fit inside " + config.maxHeightInches + " inches.");
                return;
            }
        }

        var finalHeightPx = packed.heightPx;
        var finalHeightInches = finalHeightPx / PPI;
        var docTitle = "AutoPrint_Roll_" + config.rollInches + "x" + finalHeightInches.toFixed(2) + "in";

        var output = app.documents.add(
            UnitValue(config.rollWidth, "px"),
            UnitValue(finalHeightPx, "px"),
            PPI,
            docTitle,
            NewDocumentMode.RGB,
            DocumentFill.WHITE
        );

        try {
            output.convertProfile("sRGB IEC61966-2.1", Intent.RELATIVECOLORIMETRIC, true, true);
        } catch (profileErr) {}

        var layout = packed.layout;
        for (var i = 0; i < layout.length; i++) {
            var pos = layout[i];
            var source = pos.item.doc;

            app.activeDocument = source;
            source.selection.selectAll();
            source.selection.copy(true);
            source.selection.deselect();

            app.activeDocument = output;
            var layer = output.paste();
            layer.name = pos.item.finishTag + " - " + pos.item.name;

            if (pos.rotated) layer.rotate(90);

            var bounds = layer.bounds;
            var currentX = Math.round(px(bounds[0]));
            var currentY = Math.round(px(bounds[1]));

            layer.translate(
                UnitValue(pos.x - currentX, "px"),
                UnitValue(pos.y - currentY, "px")
            );
        }

        var saveFolder = Folder.selectDialog("Select folder to save final PSD roll (Cancel to skip auto-save)");
        if (saveFolder) {
            var outFile = new File(saveFolder.fsName + "/" + sanitizeName(docTitle) + ".psd");
            var opts = new PhotoshopSaveOptions();
            opts.layers = true;
            opts.embedColorProfile = true;
            output.saveAs(outFile, opts, true, Extension.LOWERCASE);
        }

        if (config.closeSources) {
            for (var c = 0; c < validDocs.length; c++) {
                try { validDocs[c].close(SaveOptions.DONOTSAVECHANGES); } catch (ignoreErr) {}
            }
        }

        alert(
            "AutoPrint Completed (Single Roll)!\n\n" +
            "• Total Items: " + layout.length + "\n" +
            "• Exact Size: " + output.width.as("in").toFixed(2) + " in × " + output.height.as("in").toFixed(2) + " in (300 PPI, sRGB)\n" +
            "• Clusters: Glossy (Main), Glitter (Bottom-Right), Matte (Bottom-Left)"
        );

    } catch (e) {
        alert("AutoPrint Error:\n\n" + e.message + "\nLine: " + e.line);
    } finally {
        app.preferences.rulerUnits = oldUnits;
    }

})();
