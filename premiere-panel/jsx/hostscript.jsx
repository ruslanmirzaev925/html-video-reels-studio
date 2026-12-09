var VideoGraphPremiere = VideoGraphPremiere || {};

VideoGraphPremiere.TICKS_PER_SECOND = 254016000000;

VideoGraphPremiere.quote = function (value) {
    var text = String(value);
    text = text.replace(/\\/g, "\\\\");
    text = text.replace(/"/g, "\\\"");
    text = text.replace(/\r/g, "\\r");
    text = text.replace(/\n/g, "\\n");
    text = text.replace(/\t/g, "\\t");
    return "\"" + text + "\"";
};

VideoGraphPremiere.result = function (data) {
    return JSON.stringify(data);
};

VideoGraphPremiere.findMediaByPath = function (folder, path, depth) {
    if (!folder || depth > 32 || !folder.children) {
        return null;
    }
    var target = String(path).replace(/\//g, "\\").toLowerCase();
    var children = folder.children;
    for (var i = 0; i < children.numItems; i++) {
        var item = children[i];
        if (!item) {
            continue;
        }
        if (item.type === "BIN") {
            var nested = VideoGraphPremiere.findMediaByPath(item, path, depth + 1);
            if (nested) {
                return nested;
            }
        } else if (item.getMediaPath) {
            try {
                if (String(item.getMediaPath()).replace(/\//g, "\\").toLowerCase() === target) {
                    return item;
                }
            } catch (ignored) {
                // Generated project items may not have a filesystem path.
            }
        }
    }
    return null;
};

VideoGraphPremiere.collectMediaMatches = function (folder, requestedNames, matches, depth) {
    if (!folder || depth > 32 || !folder.children) {
        return;
    }
    var children = folder.children;
    for (var i = 0; i < children.numItems; i++) {
        var item = children[i];
        if (!item) {
            continue;
        }
        if (item.type === "BIN") {
            VideoGraphPremiere.collectMediaMatches(item, requestedNames, matches, depth + 1);
            continue;
        }
        if (!item.getMediaPath || (item.isSequence && item.isSequence())) {
            continue;
        }
        try {
            var path = String(item.getMediaPath() || "");
            if (!path) {
                continue;
            }
            var basename = path.replace(/\\/g, "/").split("/").pop().toLowerCase();
            if (requestedNames[basename]) {
                if (!matches[basename]) {
                    matches[basename] = [];
                }
                var normalized = path.replace(/\//g, "\\").toLowerCase();
                var seen = false;
                for (var matchIndex = 0; matchIndex < matches[basename].length; matchIndex++) {
                    if (matches[basename][matchIndex].toLowerCase() === normalized) {
                        seen = true;
                        break;
                    }
                }
                if (!seen) {
                    matches[basename].push(path);
                }
            }
        } catch (ignored) {
            // Items without a readable source path cannot be linked for export.
        }
    }
};

VideoGraphPremiere.resolveMediaPaths = function (requestedJson) {
    try {
        var project = VideoGraphPremiere.requireProject();
        var names = JSON.parse(String(requestedJson));
        if (!(names instanceof Array)) {
            throw new Error("Медиа файл аттары жараксыз.");
        }
        var requested = {};
        for (var i = 0; i < names.length; i++) {
            var name = String(names[i] || "").replace(/\\/g, "/").split("/").pop().toLowerCase();
            if (name) {
                requested[name] = true;
            }
        }
        var matches = {};
        VideoGraphPremiere.collectMediaMatches(project.rootItem, requested, matches, 0);
        return VideoGraphPremiere.result({ paths: matches });
    } catch (error) {
        return VideoGraphPremiere.result({ error: error.message || String(error) });
    }
};

VideoGraphPremiere.requireProject = function () {
    if (!app.project || !app.project.rootItem) {
        throw new Error("Premiere Pro'до долбоор ачылган эмес.");
    }
    return app.project;
};

VideoGraphPremiere.importEditableXml = function (xmlPath) {
    try {
        var project = VideoGraphPremiere.requireProject();
        if (!xmlPath || !File(xmlPath).exists) {
            throw new Error("Экспорт XML файлы табылган жок.");
        }
        var before = project.sequences.numSequences;
        var imported = project.importFiles([xmlPath], true, project.rootItem, false);
        if (!imported) {
            throw new Error("Premiere Pro FCP XML файлды импорттой алган жок. File > Import аркылуу XML'ди кол менен импорттоп көрүңүз.");
        }
        if (project.sequences.numSequences <= before) {
            throw new Error("XML импорттолду, бирок Premiere жаңы sequence түзгөн жок. File > Import аркылуу XML'ди кол менен импорттоп көрүңүз.");
        }
        var sequence = project.sequences[project.sequences.numSequences - 1];
        if (!sequence || !sequence.sequenceID) {
            throw new Error("Жаңы edit sequence ачылган жок. Premiere Project панелинен импорттолгон sequence'ди ачыңыз.");
        }
        project.openSequence(sequence.sequenceID);
        if (!project.activeSequence ||
            project.activeSequence.sequenceID !== sequence.sequenceID) {
            throw new Error("Импорттолгон edit sequence активдүү боло алган жок.");
        }
        return VideoGraphPremiere.result({
            ok: true,
            sequenceName: sequence.name,
            note: "Клиптер Premiere таймлайнында өзүнчө турат. VideoGraph эффекттери жана өткөөлдөрү көчүрүлгөн жок."
        });
    } catch (error) {
        return VideoGraphPremiere.result({ error: error.message || String(error) });
    }
};

VideoGraphPremiere.importRenderedVideo = function (videoPath) {
    try {
        var project = VideoGraphPremiere.requireProject();
        if (!videoPath || !File(videoPath).exists) {
            throw new Error("Экспорттолгон видео файл табылган жок.");
        }
        var item = VideoGraphPremiere.findMediaByPath(project.rootItem, videoPath, 0);
        if (!item) {
            if (!project.importFiles([videoPath], true, project.rootItem, false)) {
                throw new Error("Даяр видео Premiere долбооруна импорттолгон жок.");
            }
            item = VideoGraphPremiere.findMediaByPath(project.rootItem, videoPath, 0);
        }
        if (!item) {
            throw new Error("Видео импорттолду, бирок Project панелинен табылган жок.");
        }

        var sequence = project.activeSequence;
        if (!sequence) {
            sequence = project.createNewSequenceFromClips(
                "VideoGraph Render",
                [item],
                project.rootItem
            );
            if (!sequence) {
                throw new Error("Даяр видеого жаңы sequence түзүлгөн жок.");
            }
            project.openSequence(sequence.sequenceID);
            if (!project.activeSequence ||
                project.activeSequence.sequenceID !== sequence.sequenceID) {
                throw new Error("Даяр видеого түзүлгөн sequence активдүү боло алган жок.");
            }
            return VideoGraphPremiere.result({
                ok: true,
                sequenceName: sequence.name,
                insertedAt: 0,
                createdSequence: true
            });
        }

        if (!sequence.videoTracks || sequence.videoTracks.numTracks < 1) {
            throw new Error("Активдүү sequence'те видео трек табылган жок.");
        }
        var position = sequence.getPlayerPosition();
        var seconds = position && Number(position.seconds);
        if (!isFinite(seconds) || seconds < 0) {
            throw new Error("Активдүү sequence'тин playhead убактысын окуй алган жок.");
        }
        var inserted = sequence.videoTracks[0].overwriteClip(
            item,
            String(Math.round(seconds * VideoGraphPremiere.TICKS_PER_SECOND))
        );
        if (inserted !== true) {
            throw new Error("Даяр видео активдүү sequence'тин V1 трегине коюлган жок.");
        }
        return VideoGraphPremiere.result({
            ok: true,
            sequenceName: sequence.name,
            insertedAt: seconds,
            createdSequence: false
        });
    } catch (error) {
        return VideoGraphPremiere.result({ error: error.message || String(error) });
    }
};
