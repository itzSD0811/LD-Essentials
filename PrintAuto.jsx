#target photoshop

/*
    AutoPrint.jsx
    Photoshop 2022
    Roll Packing System (18-inch or 24-inch @ 300 PPI)

    - Output document created in INCHES (UnitValue(..., "in") @ 300 PPI)
    - Max height: 120 inches per finish roll
    - Multi-heuristic minimum-height packing (tightens gaps / minimizes roll length)
    - Top area: All open tabs with Checkbox + inline Qty box (Select All / Deselect All)
    - Bottom area: Only checked tabs appear in 3 laminate cards (default: Glossy Laminate)
    - Order: 1. Glossy Laminate -> 2. Glitter Laminate -> 3. Matte Laminate
    - Zero gap, No crop, No resize, No overlap, 90-degree rotation only
*/

app.bringToFront();

(function () {

    var DEFAULT_ROLL_INCHES = 24;
    var PPI = 300;
    var MAX_HEIGHT_INCHES = 120;
    var MAX_HEIGHT_PX = MAX_HEIGHT_INCHES * PPI;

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

    function pack(items, height, rollWidth, mode) {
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

                    var shortSide = Math.min(f.w - w, f.h - h);
                    var longSide = Math.max(f.w - w, f.h - h);
                    var areaWaste = (f.w * f.h) - (w * h);

                    var score;
                    if (mode === "baf") {
                        // Best Area Fit + slight top-left / y-height bias
                        score = areaWaste * 1000 + (f.y + h) * 10 + f.x;
                    } else {
                        // Best Short Side Fit + y-height bias to keep roll compact
                        score = shortSide * 100000 + longSide * 100 + (f.y + h);
                    }

                    if (score < bestScore) {
                        bestScore = score;
                        best = {
                            x: f.x,
                            y: f.y,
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

    function computeLayoutHeight(layout) {
        var maxY = 0;
        for (var i = 0; i < layout.length; i++) {
            maxY = Math.max(maxY, layout[i].y + layout[i].h);
        }
        return Math.max(1, maxY);
    }

    function sortItems(items, strategy) {
        var copy = items.slice(0);
        copy.sort(function (a, b) {
            if (strategy === "area") {
                return (b.w * b.h) - (a.w * a.h);
            }
            if (strategy === "maxSide") {
                return Math.max(b.w, b.h) - Math.max(a.w, a.h);
            }
            if (strategy === "height") {
                return b.h - a.h;
            }
            if (strategy === "perimeter") {
                return (b.w + b.h) - (a.w + a.h);
            }
            return (b.w * b.h) - (a.w * a.h);
        });
        return copy;
    }

    function packMinimumHeight(items, rollWidth) {
        var strategies = ["area", "maxSide", "height", "perimeter"];
        var modes = ["bssf", "baf"];

        var totalArea = 0;
        var maxDim = 0;
        for (var i = 0; i < items.length; i++) {
            totalArea += items[i].w * items[i].h;
            maxDim = Math.max(maxDim, items[i].w, items[i].h);
        }

        var lowerBound = Math.max(1, Math.floor(totalArea / rollWidth));
        var upperBound = Math.min(
            MAX_HEIGHT_PX,
            Math.max(lowerBound + maxDim, Math.ceil((totalArea / rollWidth) * 1.8) + maxDim)
        );

        var globalBestLayout = null;
        var globalBestHeight = Infinity;

        for (var s = 0; s < strategies.length; s++) {
            var sorted = sortItems(items, strategies[s]);

            for (var m = 0; m < modes.length; m++) {
                var mode = modes[m];
                var low = lowerBound;
                var high = Math.min(upperBound, globalBestHeight < Infinity ? globalBestHeight : upperBound);

                var bestForCombo = null;
                var bestHeightForCombo = Infinity;

                while (low <= high) {
                    var mid = Math.floor((low + high) / 2);
                    var res = pack(sorted, mid, rollWidth, mode);

                    if (res) {
                        var actualH = computeLayoutHeight(res);
                        if (actualH < bestHeightForCombo) {
                            bestHeightForCombo = actualH;
                            bestForCombo = res;
                        }
                        high = actualH - 1;
                    } else {
                        low = mid + 1;
                    }
                }

                if (bestForCombo && bestHeightForCombo < globalBestHeight) {
                    globalBestHeight = bestHeightForCombo;
                    globalBestLayout = bestForCombo;
                }
            }
        }

        return globalBestLayout;
    }

    function formatEntryRow(entry) {
        return entry.doc.name + "  [" + entry.qty + "x]  (" +
            entry.doc.width.as("in").toFixed(2) + "\" x " +
            entry.doc.height.as("in").toFixed(2) + "\")";
    }

    function showMainDialog() {
        var win = new Window("dialog", "AutoPrint - Roll Width, Tabs & Laminate");
        win.orientation = "column";
        win.alignChildren = ["fill", "top"];
        win.spacing = 8;
        win.margins = 12;

        var rollPanel = win.add("panel", undefined, "Roll Width (Inches @ 300 PPI)");
        rollPanel.orientation = "row";
        rollPanel.alignChildren = ["left", "center"];
        rollPanel.margins = 8;
        rollPanel.spacing = 18;

        var rb18 = rollPanel.add("radiobutton", undefined, "18 inch (18\" roll)");
        var rb24 = rollPanel.add("radiobutton", undefined, "24 inch (24\" roll)");
        rb18.value = (DEFAULT_ROLL_INCHES === 18);
        rb24.value = (DEFAULT_ROLL_INCHES !== 18);

        var allEntries = [];
        for (var i = 0; i < app.documents.length; i++) {
            allEntries.push({
                doc: app.documents[i],
                checked: true,
                qty: 1,
                bucket: "glossy"
            });
        }

        var topPanel = win.add("panel", undefined, "1. Select Open Tabs & Set Copies (" + allEntries.length + " open)");
        topPanel.orientation = "column";
        topPanel.alignChildren = ["fill", "top"];
        topPanel.margins = 8;
        topPanel.spacing = 5;

        var topBtnRow = topPanel.add("group");
        topBtnRow.orientation = "row";
        topBtnRow.spacing = 8;
        var btnSelectAll = topBtnRow.add("button", undefined, "Select All");
        var btnDeselectAll = topBtnRow.add("button", undefined, "Deselect All");

        var headerRow = topPanel.add("group");
        headerRow.orientation = "row";
        headerRow.alignChildren = ["left", "center"];
        var hTab = headerRow.add("statictext", undefined, "Tab Name (Size in inches)");
        hTab.preferredSize.width = 430;
        var hQty = headerRow.add("statictext", undefined, "Qty");
        hQty.preferredSize.width = 50;

        var listContainer = topPanel.add("group");
        listContainer.orientation = "column";
        listContainer.alignChildren = ["fill", "top"];
        listContainer.spacing = 3;

        var rowControls = [];
        var listBoxes = {};
        var sectionNames = ["glossy", "glitter", "matte"];
        var sectionTitles = [
            "1. Glossy Laminate (Top)",
            "2. Glitter Laminate (Middle)",
            "3. Matte Laminate (Bottom)"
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

        var visibleRows = Math.min(allEntries.length, 8);
        for (var i = 0; i < allEntries.length; i++) {
            (function (entry, idx) {
                var row = listContainer.add("group");
                row.orientation = "row";
                row.alignChildren = ["left", "center"];
                row.spacing = 8;
                if (idx >= visibleRows) {
                    row.visible = false;
                    row.maximumSize.height = 0;
                }

                var labelText = entry.doc.name + "  (" +
                    entry.doc.width.as("in").toFixed(2) + "\" x " +
                    entry.doc.height.as("in").toFixed(2) + "\")";

                var cb = row.add("checkbox", undefined, labelText);
                cb.value = entry.checked;
                cb.preferredSize.width = 430;

                var qtyBox = row.add("edittext", undefined, String(entry.qty));
                qtyBox.characters = 4;

                cb.onClick = function () {
                    entry.checked = cb.value;
                    rebuildCards();
                };

                qtyBox.onChange = function () {
                    var q = sanitizeQty(qtyBox.text);
                    qtyBox.text = String(q);
                    entry.qty = q;
                    rebuildCards();
                };

                qtyBox.onChanging = function () {
                    var q = parseInt(qtyBox.text, 10);
                    if (!isNaN(q) && q >= 1 && q <= 99) {
                        entry.qty = q;
                        rebuildCards();
                    }
                };

                rowControls.push({ cb: cb, qtyBox: qtyBox, entry: entry });
            })(allEntries[i], i);
        }

        if (allEntries.length > visibleRows) {
            topPanel.add("statictext", undefined,
                "Note: Showing first " + visibleRows + " rows in UI (all " + allEntries.length + " open tabs are tracked; use Select All / Deselect All)."
            );
        }

        btnSelectAll.onClick = function () {
            for (var i = 0; i < rowControls.length; i++) {
                rowControls[i].cb.value = true;
                rowControls[i].entry.checked = true;
            }
            rebuildCards();
        };

        btnDeselectAll.onClick = function () {
            for (var i = 0; i < rowControls.length; i++) {
                rowControls[i].cb.value = false;
                rowControls[i].entry.checked = false;
            }
            rebuildCards();
        };

        var bottomPanel = win.add("panel", undefined, "2. Laminate Sections (Checked tabs only — Order: Glossy > Glitter > Matte)");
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
                if (lb.items[i].selected) {
                    lb.items[i].entry.bucket = toKey;
                    moved = true;
                }
            }
            if (moved) rebuildCards();
        }

        function bindListInteractions(key) {
            var lb = listBoxes[key];

            lb.onDoubleClick = function () {
                if (!lb.selection) return;
                var nextKey = key === "glossy" ? "glitter" : (key === "glitter" ? "matte" : "glossy");
                moveSelected(key, nextKey);
            };

            lb.addEventListener("mousedown", function () {
                lb._dragStart = true;
            });

            lb.addEventListener("mouseup", function (evt) {
                if (!lb._dragStart) return;
                lb._dragStart = false;
                var sx = evt.screenX;
                var sy = evt.screenY;

                for (var s = 0; s < sectionNames.length; s++) {
                    var targetKey = sectionNames[s];
                    if (targetKey === key) continue;
                    var loc = listBoxes[targetKey].windowBounds;
                    if (sx >= loc.left && sx <= loc.right && sy >= loc.top && sy <= loc.bottom) {
                        moveSelected(key, targetKey);
                        break;
                    }
                }
            });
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
            bindListInteractions(key);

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

        var bulkRow = bottomPanel.add("group");
        bulkRow.orientation = "row";
        bulkRow.spacing = 8;
        var btnAllGlossy = bulkRow.add("button", undefined, "Move All Checked -> Glossy");
        var btnAllGlitter = bulkRow.add("button", undefined, "Move All Checked -> Glitter");
        var btnAllMatte = bulkRow.add("button", undefined, "Move All Checked -> Matte");

        function moveAllChecked(targetKey) {
            for (var i = 0; i < allEntries.length; i++) {
                if (allEntries[i].checked) {
                    allEntries[i].bucket = targetKey;
                }
            }
            rebuildCards();
        }

        btnAllGlossy.onClick = function () { moveAllChecked("glossy"); };
        btnAllGlitter.onClick = function () { moveAllChecked("glitter"); };
        btnAllMatte.onClick = function () { moveAllChecked("matte"); };

        rebuildCards();

        var optRow = win.add("group");
        optRow.orientation = "row";
        optRow.spacing = 14;
        var cbSkipBadPpi = optRow.add("checkbox", undefined, "Skip non-300 PPI tabs (warn instead of abort)");
        cbSkipBadPpi.value = false;
        var cbCloseSources = optRow.add("checkbox", undefined, "Close source tabs after save");
        cbCloseSources.value = false;

        var actionRow = win.add("group");
        actionRow.orientation = "row";
        actionRow.alignment = ["right", "center"];
        var btnCancel = actionRow.add("button", undefined, "Cancel", { name: "cancel" });
        var btnRun = actionRow.add("button", undefined, "Pack & Generate", { name: "ok" });

        if (win.show() != 1) return null;

        var rollInches = rb18.value ? 18 : 24;

        var buckets = { glossy: [], glitter: [], matte: [] };
        for (var i = 0; i < allEntries.length; i++) {
            var e = allEntries[i];
            if (e.checked) {
                buckets[e.bucket].push({ doc: e.doc, qty: sanitizeQty(e.qty) });
            }
        }

        return {
            rollInches: rollInches,
            rollWidth: rollInches * PPI,
            buckets: buckets,
            skipBadPpi: cbSkipBadPpi.value,
            closeSources: cbCloseSources.value
        };
    }

    function buildSectionItems(entries, rollInches, rollWidth, skipBadPpi, warnings) {
        var items = [];
        var validDocs = [];

        for (var i = 0; i < entries.length; i++) {
            var d = entries[i].doc;
            var qty = entries[i].qty;

            if (d.width.as("px") > rollWidth) {
                alert("Document exceeds " + rollInches + "-inch roll width:\n" + d.name);
                return null;
            }

            if (Math.abs(d.resolution - PPI) > 0.01) {
                if (skipBadPpi) {
                    warnings.push("Skipped (not 300 PPI): " + d.name);
                    continue;
                } else {
                    alert("Incorrect resolution:\n" + d.name + "\nExpected: 300 PPI");
                    return null;
                }
            }

            var w = Math.round(d.width.as("px"));
            var h = Math.round(d.height.as("px"));
            if (w <= 0 || h <= 0) {
                alert("Invalid document dimensions: " + d.name);
                return null;
            }

            validDocs.push(d);
            for (var q = 0; q < qty; q++) {
                items.push({
                    doc: d,
                    w: w,
                    h: h,
                    name: d.name
                });
            }
        }

        return { items: items, validDocs: validDocs };
    }

    function packSectionDocument(sectionMeta, entries, rollInches, rollWidth, skipBadPpi, warnings, saveFolder) {
        var built = buildSectionItems(entries, rollInches, rollWidth, skipBadPpi, warnings);
        if (!built) return null;
        if (built.items.length === 0) return null;

        var items = built.items;
        var bestLayout = packMinimumHeight(items, rollWidth);

        if (!bestLayout) {
            alert(
                "Error: Maximum height exceeded for " + sectionMeta.label + "!\n\n" +
                "Selected photos cannot fit within " + MAX_HEIGHT_INCHES + " inches at " + rollInches + "-inch width."
            );
            return null;
        }

        var finalHeightPx = computeLayoutHeight(bestLayout);
        var finalHeightInches = finalHeightPx / PPI;

        if (finalHeightInches > MAX_HEIGHT_INCHES) {
            alert(
                "Error: Maximum height exceeded for " + sectionMeta.label + "!\n\n" +
                "Required: " + finalHeightInches.toFixed(2) + " in (Max: " + MAX_HEIGHT_INCHES + " in)"
            );
            return null;
        }

        var heightInchesStr = finalHeightInches.toFixed(2);
        var docTitle = "AutoPrint_" + sectionMeta.tag + "_" + rollInches + "x" + heightInchesStr + "in";

        var output = app.documents.add(
            UnitValue(rollInches, "in"),
            UnitValue(finalHeightInches, "in"),
            PPI,
            docTitle,
            NewDocumentMode.RGB,
            DocumentFill.WHITE
        );

        for (var i = 0; i < bestLayout.length; i++) {
            var position = bestLayout[i];
            var source = position.item.doc;

            app.activeDocument = source;
            source.selection.selectAll();
            source.selection.copy(true);
            source.selection.deselect();

            app.activeDocument = output;
            var layer = output.paste();
            layer.name = position.item.name;

            if (position.rotated) {
                layer.rotate(90);
            }

            var bounds = layer.bounds;
            var currentX = Math.round(px(bounds[0]));
            var currentY = Math.round(px(bounds[1]));

            layer.translate(
                UnitValue(position.x - currentX, "px"),
                UnitValue(position.y - currentY, "px")
            );
        }

        var savedPath = null;
        if (saveFolder) {
            var outFile = new File(saveFolder.fsName + "/" + sanitizeName(docTitle) + ".psd");
            var opts = new PhotoshopSaveOptions();
            opts.layers = true;
            opts.embedColorProfile = true;
            output.saveAs(outFile, opts, true, Extension.LOWERCASE);
            savedPath = outFile.fsName;
        }

        return {
            label: sectionMeta.label,
            doc: output,
            count: items.length,
            heightInches: heightInchesStr,
            savedPath: savedPath,
            validDocs: built.validDocs
        };
    }

    try {
        if (app.documents.length < 1) {
            alert("No open Photoshop documents found.");
            return;
        }

        var config = showMainDialog();
        if (!config) return;

        var totalAssigned =
            config.buckets.glossy.length +
            config.buckets.glitter.length +
            config.buckets.matte.length;

        if (totalAssigned < 1) {
            alert("Please check at least one document to pack.");
            return;
        }

        var saveFolder = Folder.selectDialog("Select folder to save final PSD roll(s) (Cancel to skip auto-save)");

        var warnings = [];
        var results = [];
        var docsToClose = [];

        for (var s = 0; s < FINISH_ORDER.length; s++) {
            var meta = FINISH_ORDER[s];
            var entries = config.buckets[meta.key];
            if (!entries || entries.length === 0) continue;

            var res = packSectionDocument(
                meta,
                entries,
                config.rollInches,
                config.rollWidth,
                config.skipBadPpi,
                warnings,
                saveFolder
            );
            if (!res) return;

            results.push(res);
            for (var v = 0; v < res.validDocs.length; v++) {
                docsToClose.push(res.validDocs[v]);
            }
        }

        if (results.length === 0) {
            alert("Nothing was packed (check PPI warnings).");
            return;
        }

        app.activeDocument = results[results.length - 1].doc;

        if (config.closeSources) {
            for (var c = 0; c < docsToClose.length; c++) {
                try {
                    docsToClose[c].close(SaveOptions.DONOTSAVECHANGES);
                } catch (ignoreErr) {}
            }
        }

        var summary = "AutoPrint completed (" + config.rollInches + "\" roll, Order: Glossy > Glitter > Matte):\n\n";
        for (var r = 0; r < results.length; r++) {
            summary += (r + 1) + ". " + results[r].label +
                " — " + results[r].count + " items, " + config.rollInches + "\" x " + results[r].heightInches + "\"\n";
        }
        if (warnings.length > 0) {
            summary += "\nWarnings:\n- " + warnings.join("\n- ");
        }

        alert(summary);

    } catch (e) {
        alert("AutoPrint Error:\n\n" + e.message + "\nLine: " + e.line);
    } finally {
        app.preferences.rulerUnits = oldUnits;
    }

})();
