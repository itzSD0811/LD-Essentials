#target photoshop

/*
    AutoPrint.jsx
    Photoshop 2022
    24-inch Roll Packing System

    7200px width @ 300 PPI
    Max height: 120 inches (36000px)
    Tab selection dialog with Select All / Deselect All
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

    var oldUnits = app.preferences.rulerUnits;
    app.preferences.rulerUnits = Units.PIXELS;

    function px(value) {
        return value.as("px");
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
                result.push({
                    x: f.x,
                    y: f.y,
                    w: used.x - f.x,
                    h: f.h
                });
            }

            if (used.x + used.w < f.x + f.w) {
                result.push({
                    x: used.x + used.w,
                    y: f.y,
                    w: f.x + f.w - (used.x + used.w),
                    h: f.h
                });
            }

            if (used.y > f.y) {
                result.push({
                    x: f.x,
                    y: f.y,
                    w: f.w,
                    h: used.y - f.y
                });
            }

            if (used.y + used.h < f.y + f.h) {
                result.push({
                    x: f.x,
                    y: used.y + used.h,
                    w: f.w,
                    h: f.y + f.h - (used.y + used.h)
                });
            }
        }

        // Remove empty and contained rectangles

        var cleaned = [];

        for (var a = 0; a < result.length; a++) {

            var discard = false;

            if (result[a].w <= 0 || result[a].h <= 0)
                continue;

            for (var b = 0; b < result.length; b++) {

                if (a != b && contains(result[b], result[a])) {
                    discard = true;
                    break;
                }
            }

            if (!discard)
                cleaned.push(result[a]);
        }

        return cleaned;
    }

    function pack(items, height) {

        var free = [{
            x: 0,
            y: 0,
            w: ROLL_WIDTH,
            h: height
        }];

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

                    if (w > f.w || h > f.h)
                        continue;

                    var shortSide = Math.min(
                        f.w - w,
                        f.h - h
                    );

                    var longSide = Math.max(
                        f.w - w,
                        f.h - h
                    );

                    var score =
                        shortSide * 100000 + longSide;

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

            if (!best)
                return null;

            placements.push(best);

            free = splitFreeRect(free, best);
        }

        return placements;
    }

    // Function to show document selection dialog with checkboxes
    function showDocumentSelector() {
        var win = new Window("dialog", "Select Tabs for AutoPrint");
        win.orientation = "column";
        win.alignChildren = ["fill", "top"];
        win.spacing = 10;
        win.margins = 16;

        var infoText = win.add("statictext", undefined, "Select the open documents to include in the final print page:");

        // Panel for checkboxes
        var listPanel = win.add("panel", undefined, "Open Documents (" + app.documents.length + ")");
        listPanel.orientation = "column";
        listPanel.alignChildren = ["left", "top"];
        listPanel.margins = 12;
        listPanel.spacing = 6;
        listPanel.maximumSize.height = 400; // Prevent dialog from getting too tall

        var checkboxes = [];
        for (var i = 0; i < app.documents.length; i++) {
            var doc = app.documents[i];
            var cb = listPanel.add("checkbox", undefined, doc.name + "  (" + (doc.width.as("in")).toFixed(2) + "\" x " + (doc.height.as("in")).toFixed(2) + "\")");
            cb.value = true; // Selected by default
            cb.docRef = doc;
            checkboxes.push(cb);
        }

        // Select All / Deselect All buttons
        var selBtnGroup = win.add("group");
        selBtnGroup.orientation = "row";
        selBtnGroup.alignChildren = ["left", "center"];
        var btnSelectAll = selBtnGroup.add("button", undefined, "Select All");
        var btnDeselectAll = selBtnGroup.add("button", undefined, "Deselect All");

        btnSelectAll.onClick = function () {
            for (var i = 0; i < checkboxes.length; i++) {
                checkboxes[i].value = true;
            }
        };

        btnDeselectAll.onClick = function () {
            for (var i = 0; i < checkboxes.length; i++) {
                checkboxes[i].value = false;
            }
        };

        // Divider
        var sep = win.add("panel");
        sep.alignment = "fill";
        sep.preferredSize.height = 1;

        // OK / Cancel buttons
        var actionGroup = win.add("group");
        actionGroup.orientation = "row";
        actionGroup.alignment = ["right", "center"];
        var btnCancel = actionGroup.add("button", undefined, "Cancel", { name: "cancel" });
        var btnOK = actionGroup.add("button", undefined, "Proceed", { name: "ok" });

        if (win.show() != 1) {
            return null; // User cancelled
        }

        var selectedDocs = [];
        for (var i = 0; i < checkboxes.length; i++) {
            if (checkboxes[i].value) {
                selectedDocs.push(checkboxes[i].docRef);
            }
        }

        return selectedDocs;
    }

    try {

        if (app.documents.length < 1) {
            alert("No open Photoshop documents found.");
            return;
        }

        // Ask user which tabs to include
        var chosenDocs = showDocumentSelector();

        if (!chosenDocs) {
            return; // User clicked Cancel
        }

        if (chosenDocs.length < 1) {
            alert("Please select at least one document to print.");
            return;
        }

        var docs = [];

        for (var i = 0; i < chosenDocs.length; i++) {

            var d = chosenDocs[i];

            if (d.width.as("px") > ROLL_WIDTH) {
                alert(
                    "Document exceeds 24-inch roll width:\n" +
                    d.name
                );
                return;
            }

            if (Math.abs(d.resolution - PPI) > 0.01) {
                alert(
                    "Incorrect resolution:\n" +
                    d.name +
                    "\nExpected: 300 PPI"
                );
                return;
            }

            var w = Math.round(d.width.as("px"));
            var h = Math.round(d.height.as("px"));

            if (w <= 0 || h <= 0) {
                alert("Invalid document dimensions: " + d.name);
                return;
            }

            docs.push({
                doc: d,
                w: w,
                h: h,
                name: d.name
            });
        }

        // Sort largest area first

        docs.sort(function (a, b) {
            return (b.w * b.h) - (a.w * a.h);
        });

        // Calculate upper height limit

        var low = 1;
        var high = 0;

        for (var i = 0; i < docs.length; i++) {
            high += Math.max(docs[i].w, docs[i].h);
        }

        // Cap search height to MAX_HEIGHT_PX to fail fast if impossible
        var searchHigh = Math.min(high, MAX_HEIGHT_PX);

        // Binary search for a compact layout

        var bestLayout = null;

        while (low <= searchHigh) {

            var mid = Math.floor((low + searchHigh) / 2);

            var result = pack(docs, mid);

            if (result) {

                bestLayout = result;
                searchHigh = mid - 1;

            } else {

                low = mid + 1;
            }
        }

        if (!bestLayout) {
            alert(
                "Error: Maximum height exceeded!\n\n" +
                "The selected documents cannot fit within the maximum allowed height of " +
                MAX_HEIGHT_INCHES + " inches (" + MAX_HEIGHT_PX + " px) at 24 inches width."
            );
            return;
        }

        // Actual required height

        var finalHeight = 0;

        for (var i = 0; i < bestLayout.length; i++) {

            finalHeight = Math.max(
                finalHeight,
                bestLayout[i].y + bestLayout[i].h
            );
        }

        finalHeight = Math.max(1, finalHeight);

        // Final safety check on max height
        if (finalHeight > MAX_HEIGHT_PX) {
            alert(
                "Error: Maximum height exceeded!\n\n" +
                "Required height: " + (finalHeight / PPI).toFixed(2) + " inches\n" +
                "Maximum allowed height: " + MAX_HEIGHT_INCHES + " inches"
            );
            return;
        }

        // Create final document

        var output = app.documents.add(
            UnitValue(ROLL_WIDTH, "px"),
            UnitValue(finalHeight, "px"),
            PPI,
            "AutoPrint_Final",
            NewDocumentMode.RGB,
            DocumentFill.WHITE
        );

        // Place each source as a separate layer

        for (var i = 0; i < docs.length; i++) {

            var source = docs[i].doc;
            var position = bestLayout[i];

            app.activeDocument = source;

            source.selection.selectAll();
            source.selection.copy(true);
            source.selection.deselect();

            app.activeDocument = output;

            var layer = output.paste();

            layer.name = docs[i].name;

            // Rotate without resizing

            if (position.rotated) {
                layer.rotate(90);
            }

            // Read actual pasted layer bounds

            var bounds = layer.bounds;

            var currentX = px(bounds[0]);
            var currentY = px(bounds[1]);

            var targetX = position.x;
            var targetY = position.y;

            layer.translate(
                UnitValue(targetX - currentX, "px"),
                UnitValue(targetY - currentY, "px")
            );
        }

        app.activeDocument = output;

        alert(
            "AutoPrint completed!\n\n" +
            "Photos: " + docs.length + "\n" +
            "Width: 24 inches\n" +
            "Height: " + (finalHeight / PPI).toFixed(2) +
            " inches (Max: " + MAX_HEIGHT_INCHES + " in)\n" +
            "Resolution: 300 PPI\n" +
            "Gap: 0\n\n" +
            "All photos remain editable layers."
        );

        // Save PSD

        var saveFile = File.saveDialog(
            "Save AutoPrint PSD",
            "*.psd"
        );

        if (saveFile) {

            var options = new PhotoshopSaveOptions();

            options.layers = true;
            options.embedColorProfile = true;

            output.saveAs(
                saveFile,
                options,
                true,
                Extension.LOWERCASE
            );
        }

    } catch (e) {

        alert(
            "AutoPrint Error:\n\n" +
            e.message +
            "\nLine: " + e.line
        );

    } finally {

        app.preferences.rulerUnits = oldUnits;
    }

})();