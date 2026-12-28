#target photoshop

/*
    FillCenter.jsx
    Photoshop 2022

    Optional 90-degree rotation (CW / CCW / None), then proportionally
    scale the active layer (no stretching) to fill/cover the canvas,
    and center it.
*/

app.bringToFront();

(function () {

    var oldUnits = app.preferences.rulerUnits;
    app.preferences.rulerUnits = Units.PIXELS;

    function askRotateOption() {
        var win = new Window("dialog", "Fill & Center Options");
        win.orientation = "column";
        win.alignChildren = ["fill", "top"];
        win.margins = 16;
        win.spacing = 10;

        win.add("statictext", undefined, "Rotate 90° before filling & centering?");

        var btnRow = win.add("group");
        btnRow.orientation = "row";
        btnRow.spacing = 8;

        var choice = null;

        var btnCW = btnRow.add("button", undefined, "Rotate 90° CW");
        var btnCCW = btnRow.add("button", undefined, "Rotate 90° CCW");
        var btnNo = btnRow.add("button", undefined, "No Rotate");
        var btnCancel = btnRow.add("button", undefined, "Cancel", { name: "cancel" });

        btnCW.onClick = function () { choice = 90; win.close(1); };
        btnCCW.onClick = function () { choice = -90; win.close(1); };
        btnNo.onClick = function () { choice = 0; win.close(1); };

        if (win.show() != 1) return null;
        return choice;
    }

    try {
        if (app.documents.length < 1) {
            alert("No open Photoshop document found.");
            return;
        }

        var doc = app.activeDocument;
        var layer = doc.activeLayer;

        if (!layer) {
            alert("No active layer found.");
            return;
        }

        if (layer.allLocked) {
            alert("Active layer is locked. Unlock it first.");
            return;
        }

        var rotateAngle = askRotateOption();
        if (rotateAngle === null) return;

        doc.suspendHistory("Fill & Center Layer", "runFillCenter()");

        function runFillCenter() {
            if (layer.isBackgroundLayer) {
                layer.name = "Layer 0";
            }

            if (rotateAngle !== 0) {
                layer.rotate(rotateAngle);
            }

            var docW = doc.width.as("px");
            var docH = doc.height.as("px");

            var b = layer.bounds;
            var left = b[0].as("px");
            var top = b[1].as("px");
            var right = b[2].as("px");
            var bottom = b[3].as("px");

            var layerW = right - left;
            var layerH = bottom - top;

            if (layerW <= 0 || layerH <= 0) {
                alert("Active layer has no valid dimensions.");
                return;
            }

            // Cover / Fill scale without stretching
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
        }

    } catch (e) {
        alert("FillCenter Error:\n\n" + e.message + "\nLine: " + e.line);
    } finally {
        app.preferences.rulerUnits = oldUnits;
    }

})();