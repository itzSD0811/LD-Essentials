#target photoshop

/*
    StampAndBlur.jsx
    Photoshop 2022

    1. Stamp visible layers to a new top layer (Ctrl+Shift+Alt+E)
    2. Scale the layer directly beneath the stamped layer proportionally
       to fill/cover the entire canvas (no stretching; width/height overflow OK)
    3. Center the scaled lower layer on the canvas
    4. Apply Gaussian Blur to the lower layer
    5. Remember last used blur radius across tabs & sessions (default: 89.9 px)
*/

app.bringToFront();

(function () {

    var DEFAULT_RADIUS = 89.9;
    var PREF_FILE = new File(Folder.userData.fsName + "/AutoPrint_StampBlur_Pref.txt");

    function loadLastRadius() {
        try {
            if (PREF_FILE.exists && PREF_FILE.open("r")) {
                var raw = PREF_FILE.read();
                PREF_FILE.close();
                var val = parseFloat(raw);
                if (!isNaN(val) && val >= 0.1 && val <= 1000) {
                    return val;
                }
            }
        } catch (e) {}
        return DEFAULT_RADIUS;
    }

    function saveLastRadius(val) {
        try {
            if (PREF_FILE.open("w")) {
                PREF_FILE.write(String(val));
                PREF_FILE.close();
            }
        } catch (e) {}
    }

    function stampVisible() {
        var idMrgV = charIDToTypeID("MrgV");
        var desc = new ActionDescriptor();
        desc.putBoolean(charIDToTypeID("Dplc"), true);
        executeAction(idMrgV, desc, DialogModes.NO);
    }

    function applyGaussianBlur(radius) {
        var idGsnB = charIDToTypeID("GsnB");
        var desc = new ActionDescriptor();
        desc.putUnitDouble(charIDToTypeID("Rds "), charIDToTypeID("#Pxl"), radius);
        executeAction(idGsnB, desc, DialogModes.NO);
    }

    function scaleLayerToCoverCanvas(layer, doc) {
        var oldUnits = app.preferences.rulerUnits;
        app.preferences.rulerUnits = Units.PIXELS;

        try {
            var docW = doc.width.as("px");
            var docH = doc.height.as("px");

            var b = layer.bounds;
            var left = b[0].as("px");
            var top = b[1].as("px");
            var right = b[2].as("px");
            var bottom = b[3].as("px");

            var layerW = right - left;
            var layerH = bottom - top;

            if (layerW <= 0 || layerH <= 0) return;

            // Proportional "cover" scale: fills entire canvas without stretching
            var scaleRatio = Math.max(docW / layerW, docH / layerH);
            var scalePercent = scaleRatio * 100;

            if (Math.abs(scalePercent - 100) > 0.01) {
                layer.resize(scalePercent, scalePercent, AnchorPosition.MIDDLECENTER);
            }

            // Re-read bounds and center on canvas
            b = layer.bounds;
            var newLeft = b[0].as("px");
            var newTop = b[1].as("px");
            var newRight = b[2].as("px");
            var newBottom = b[3].as("px");

            var layerCenterX = (newLeft + newRight) / 2;
            var layerCenterY = (newTop + newBottom) / 2;

            var docCenterX = docW / 2;
            var docCenterY = docH / 2;

            layer.translate(
                UnitValue(docCenterX - layerCenterX, "px"),
                UnitValue(docCenterY - layerCenterY, "px")
            );
        } finally {
            app.preferences.rulerUnits = oldUnits;
        }
    }

    function askBlurRadius(initialValue) {
        var win = new Window("dialog", "Stamp & Blur Lower Layer");
        win.orientation = "column";
        win.alignChildren = ["fill", "top"];
        win.margins = 16;
        win.spacing = 10;

        win.add("statictext", undefined, "Gaussian Blur radius for the lower background layer (px):");

        var row = win.add("group");
        row.orientation = "row";
        row.alignChildren = ["left", "center"];
        var input = row.add("edittext", undefined, String(initialValue));
        input.characters = 8;
        row.add("statictext", undefined, "px  (Default: 89.9)");

        var btnRow = win.add("group");
        btnRow.orientation = "row";
        btnRow.alignment = ["right", "center"];
        var btnCancel = btnRow.add("button", undefined, "Cancel", { name: "cancel" });
        var btnOK = btnRow.add("button", undefined, "Apply", { name: "ok" });

        input.active = true;

        if (win.show() != 1) {
            return null;
        }

        var val = parseFloat(input.text);
        if (isNaN(val) || val < 0.1 || val > 1000) {
            alert("Please enter a valid blur radius between 0.1 and 1000.");
            return null;
        }
        return val;
    }

    try {
        if (app.documents.length < 1) {
            alert("No open Photoshop document found.");
            return;
        }

        var doc = app.activeDocument;
        var lastRadius = loadLastRadius();
        var radius = askBlurRadius(lastRadius);
        if (radius === null) return;

        saveLastRadius(radius);

        doc.suspendHistory("Stamp, Fill & Blur Lower Layer", "runWorkflow()");

        function runWorkflow() {
            // 1. Stamp visible layers (creates new stamped layer at top)
            stampVisible();
            var stampedLayer = doc.activeLayer;

            // Find the layer directly beneath stampedLayer in the same parent/group
            var parent = stampedLayer.parent;
            var layers = parent.layers;
            var targetLowerLayer = null;

            for (var i = 0; i < layers.length; i++) {
                if (layers[i] === stampedLayer && i + 1 < layers.length) {
                    targetLowerLayer = layers[i + 1];
                    break;
                }
            }

            if (!targetLowerLayer) {
                alert("Stamped layer created, but no lower layer was found.");
                return;
            }

            doc.activeLayer = targetLowerLayer;

            try {
                // 2. Scale proportionally to cover canvas + center (no stretching)
                scaleLayerToCoverCanvas(targetLowerLayer, doc);

                // 3. Apply Gaussian Blur
                applyGaussianBlur(radius);
            } catch (err) {
                alert(
                    "Stamped layer created, but the lower layer ('" + targetLowerLayer.name +
                    "') could not be scaled/blurred directly (e.g., Adjustment/Type/locked layer).\n\n" +
                    err.message
                );
            }

            // Keep stamped layer selected
            doc.activeLayer = stampedLayer;
        }

    } catch (e) {
        alert("StampAndBlur Error:\n\n" + e.message + "\nLine: " + e.line);
    }

})();