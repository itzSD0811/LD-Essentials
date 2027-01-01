#target photoshop

/*
    AutoPrint.jsx
    Photoshop 2022
    24-inch Roll Packing System

    7200px width @ 300 PPI
    Max height: 120 inches (36000px) per finish roll
    Top area: All open tabs with Checkbox + inline Qty box (Select All / Deselect All)
    Bottom area: Only checked tabs appear in 3 laminate cards (default: Glossy Laminate)
    Order:
      1. Glossy Laminate
      2. Glitter Laminate
      3. Matte Laminate
    Zero gap
    No crop
    No resize
    No overlap
    90-degree rotation only
    Individual editable layers
*/

app.bringToFront();

(function () {

    var ROLL_WIDTH = 7200;
    var PPI = 300;
    var MAX_HEIGHT_INCHES = 120;
    var MAX_HEIGHT_PX = MAX_HEIGHT_INCHES * PPI; // 36000 px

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

    function pack(items, height) {
        var free = [{ x: 0, y: 0, w: ROLL_WIDTH, h: height }];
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
                    var score = shortSide * 100000 + longSide;

                    if (score < bestScore) {
                        bestScore = score;
                        best = {
                            x: f.x,
                            y: f.y,
                            w: w,
                            h: h,
                            rotated: r == 1,
                            index: i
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

    function formatEntryRow(entry) {
        return entry.doc.name + "  [" + entry.qty + "x]  (" +
            entry.doc.width.as("in").toFixed(2) + "\" x " +
            entry.doc.height.as("in").toFixed(2) + "\")";
    }

    // Main UI: Top Checkbox + Qty list -> Bottom 3 Laminate Cards
    function showMainDialog() {
        var win = new Window("dialog", "AutoPrint - Select Tabs & Assign Laminate");
        win.orientation = "column";
        win.alignChildren = ["fill", "top"];
        win.spacing = 10;
        win.margins = 14;

        // Track state for all open documents
        var allEntries = [];
        for (var i = 0; i < app.documents.length; i++) {
            allEntries.push({
                doc: app.documents[i],
                checked: true,
                qty: 1,
                bucket: "glossy" // default section
            });
        }

        // --- TOP SECTION: Checkboxes + inline Qty ---
        var topPanel = win.add("panel", undefined, "1. Select Open Tabs & Set Copies (" + allEntries.length + " open)");
        topPanel.orientation = "column";
        topPanel.alignChildren = ["fill", "top"];
        topPanel.margins = 10;
        topPanel.spacing = 6;

        var topBtnRow = topPanel.add("group");
        topBtnRow.orientation = "row";
        topBtnRow.spacing = 8;
        var btnSelectAll = topBtnRow.add("button", undefined, "Select All");
        var btnDeselectAll = topBtnRow.add("button", undefined, "Deselect All");

        // Header row
        var headerRow = topPanel.add("group");
        headerRow.orientation = "row";
        headerRow.alignChildren = ["left", "center"];
        var hTab = headerRow.add("statictext", undefined, "Tab Name (Size in inches)");
        hTab.preferredSize.width = 430;
        var hQty = headerRow.add("statictext", undefined, "Qty");
        hQty.preferredSize.width = 50;

        // Scroll-safe container (2 columns if many docs)
        var listWrap = topPanel.add("group");
        listWrap.orientation = "column";
        listWrap.alignChildren = ["fill", "top"];
        listWrap.spacing = 4;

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

        for (var i = 0; i < allEntries.length; i++) {
            (function (entry) {
                var row = listWrap.add("group");
                row.orientation = "row";
                row.alignChildren = ["left", "center"];
                row.spacing = 8;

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
            })(allEntries[i]);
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

        // --- BOTTOM SECTION: 3 Laminate Cards ---
        var bottomPanel = win.add("panel", undefined, "2. Laminate Sections (Checked tabs only — Order: Glossy > Glitter > Matte)");
        bottomPanel.orientation = "column";
        bottomPanel.alignChildren = ["fill", "top"];
        bottomPanel.margins = 10;
        bottomPanel.spacing = 6;

        bottomPanel.add("statictext", undefined, "Select item(s) and click move buttons, double-click to cycle, or drag between cards.");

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
            p.margins = 8;
            p.spacing = 6;

            var lb = p.add("listbox", undefined, [], { multiselect: true });
            lb.preferredSize = [270, 190];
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

        // Bulk move buttons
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

        // Options row
        var optRow = win.add("group");
        optRow.orientation = "row";
        optRow.spacing = 14;
        var cbSkipBadPpi = optRow.add("checkbox", undefined, "Skip non-300 PPI tabs (warn instead of abort)");
        cbSkipBadPpi.value = false;
        var cbCloseSources = optRow.add("checkbox", undefined, "Close source tabs after save");
        cbCloseSources.value = false;

        // OK / Cancel
        var actionRow = win.add("group");
        actionRow.orientation = "row";
        actionRow.alignment = ["right", "center"];
        var btnCancel = actionRow.add("button", undefined, "Cancel", { name: "cancel" });
        var btnRun = actionRow.add("button", undefined, "Pack & Generate", { name: "ok" });

        if (win.show() != 1) return null;

        var buckets = { glossy: [], glitter: [], matte: [] };
        for (var i = 0; i < allEntries.length; i++) {
            var e = allEntries[i];
            if (e.checked) {
                buckets[e.bucket].push({ doc: e.doc, qty: sanitizeQty(e.qty) });
            }
        }

        return {
            buckets: buckets,
            skipBadPpi: cbSkipBadPpi.value,
            closeSources: cbCloseSources.value
        };
    }

    function buildSectionItems(entries, skipBadPpi, warnings) {
        var items = [];
        var validDocs = [];

        for (var i = 0; i < entries.length; i++) {
            var d = entries[i].doc;
            var qty = entries[i].qty;

            if (d.width.as("px") > ROLL_WIDTH) {
                alert("Document exceeds 24-inch roll width:\n" + d.name);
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

        items.sort(function (a, b) {
            return (b.w * b.h) - (a.w * a.h);
        });

        return { items: items, validDocs: validDocs };
    }

    function packSectionDocument(sectionMeta, entries, skipBadPpi, warnings, saveFolder) {
        var built = buildSectionItems(entries, skipBadPpi, warnings);
        if (!built) return null;
        if (built.items.length === 0) return null;

        var items = built.items;

        var low = 1;
        var high = 0;
        for (var i = 0; i < items.length; i++) {
            high += Math.max(items[i].w, items[i].h);
        }

        var searchHigh = Math.min(high, MAX_HEIGHT_PX);
        var bestLayout = null;

        while (low <= searchHigh) {
            var mid = Math.floor((low + searchHigh) / 2);
            var result = pack(items, mid);
            if (result) {
                bestLayout = result;
                searchHigh = mid - 1;
            } else {
                low = mid + 1;
            }
        }

        if (!bestLayout) {
            alert(
                "Error: Maximum height exceeded for " + sectionMeta.label + "!\n\n" +
                "Selected photos cannot fit within " + MAX_HEIGHT_INCHES + " inches (" + MAX_HEIGHT_PX + " px) at 24-inch width."
            );
            return null;
        }

        var finalHeight = 0;
        for (var i = 0; i < bestLayout.length; i++) {
            finalHeight = Math.max(finalHeight, bestLayout[i].y + bestLayout[i].h);
        }
        finalHeight = Math.max(1, finalHeight);

        if (finalHeight > MAX_HEIGHT_PX) {
            alert(
                "Error: Maximum height exceeded for " + sectionMeta.label + "!\n\n" +
                "Required: " + (finalHeight / PPI).toFixed(2) + " in (Max: " + MAX_HEIGHT_INCHES + " in)"
            );
            return null;
        }

        var heightInches = (finalHeight / PPI).toFixed(2);
        var docTitle = "AutoPrint_" + sectionMeta.tag + "_24x" + heightInches + "in";

        var output = app.documents.add(
            UnitValue(ROLL_WIDTH, "px"),
            UnitValue(finalHeight, "px"),
            PPI,
            docTitle,
            NewDocumentMode.RGB,
            DocumentFill.WHITE
        );

        for (var i = 0; i < items.length; i++) {
            var source = items[i].doc;
            var position = bestLayout[i];

            app.activeDocument = source;
            source.selection.selectAll();
            source.selection.copy(true);
            source.selection.deselect();

            app.activeDocument = output;
            var layer = output.paste();
            layer.name = items[i].name;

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
            heightInches: heightInches,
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

        // Strict order: 1. Glossy Laminate -> 2. Glitter Laminate -> 3. Matte Laminate
        for (var s = 0; s < FINISH_ORDER.length; s++) {
            var meta = FINISH_ORDER[s];
            var entries = config.buckets[meta.key];
            if (!entries || entries.length === 0) continue;

            var res = packSectionDocument(meta, entries, config.skipBadPpi, warnings, saveFolder);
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

        var summary = "AutoPrint completed (Order: Glossy > Glitter > Matte):\n\n";
        for (var r = 0; r < results.length; r++) {
            summary += (r + 1) + ". " + results[r].label +
                " — " + results[r].count + " items, 24\" x " + results[r].heightInches + "\"\n";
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
