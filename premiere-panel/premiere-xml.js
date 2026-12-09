(function (root, factory) {
  var api = factory();
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  root.VideoGraphPremiereXml = api;
}(this, function () {
  "use strict";

  var TICKS_PER_SECOND = 254016000000;

  function escapeXml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");
  }

  function fileUrl(path) {
    var normalized = String(path).replace(/\\/g, "/");
    var isUnc = normalized.indexOf("//") === 0;
    normalized = normalized.replace(/^\/+/, "");
    var parts = normalized.split("/").map(function (part) {
      return encodeURIComponent(part).replace(/['!*()]/g, function (character) {
        return "%" + character.charCodeAt(0).toString(16).toUpperCase();
      });
    });
    if (!isUnc && parts.length) {
      parts[0] = parts[0].replace(/%3A/gi, ":");
    }
    return isUnc ? "file://" + parts.join("/") : "file:///" + parts.join("/");
  }

  function isAbsoluteWindowsPath(path) {
    return /^[A-Za-z]:[\\/]/.test(path) || /^\\\\[^\\]+\\[^\\]+/.test(path);
  }

  function frameCount(seconds, fps) {
    return Math.max(1, Math.round(seconds * fps));
  }

  function buildXml(project) {
    if (!project || !Array.isArray(project.clips) || project.clips.length === 0) {
      throw new Error("Premiere таймлайны үчүн кеминде бир клип керек.");
    }
    var fps = Number(project.fps);
    var width = Number(project.width);
    var height = Number(project.height);
    if (!isFinite(fps) || fps < 1 || fps > 120 ||
        !isFinite(width) || width < 1 || !isFinite(height) || height < 1) {
      throw new Error("Таймлайндын FPS же өлчөмү жараксыз.");
    }

    var clips = [];
    var durationFrames = 0;
    for (var i = 0; i < project.clips.length; i++) {
      var source = project.clips[i];
      var path = String(source.path || "");
      var duration = Number(source.duration);
      var type = String(source.type || "");
      if (!isAbsoluteWindowsPath(path)) {
        throw new Error("«" + (source.name || "Клип " + (i + 1)) +
          "» файлынын компьютериндеги жолу табылган жок. Медиа файлды панелге кайра тандаңыз.");
      }
      if (!isFinite(duration) || duration <= 0 || (type !== "video" && type !== "image")) {
        throw new Error("Таймлайндагы " + (i + 1) + "-клиптин түрү же узактыгы жараксыз.");
      }
      if (source.reverse || source.freeze || source.loop ||
          (source.speed != null && Math.abs(Number(source.speed) - 1) > 0.0001)) {
        throw new Error("«" + (source.name || "Клип " + (i + 1)) +
          "» ылдамдык/кайтаруу/кайталоо эффектисин түзөтүлүүчү таймлайнга көчүрүү мүмкүн эмес. " +
          "Бул өзгөчө эффектти сактоо үчүн даяр видео экспортун колдонуңуз.");
      }
      var frames = frameCount(duration, fps);
      var mediaDuration = Number(source.mediaDuration);
      if (type === "video" && (!isFinite(mediaDuration) || mediaDuration <= 0 ||
          duration > mediaDuration + 0.0001)) {
        throw new Error("«" + (source.name || "Клип " + (i + 1)) +
          "» таймлайндагы узактыгы баштапкы видеодон узун. Аны loop кылып колдонгон болсоңуз, даяр видео экспортун тандаңыз.");
      }
      clips.push({
        path: path,
        name: String(source.name || "Clip " + (i + 1)),
        type: type,
        frames: frames,
        mediaFrames: type === "video" ? frameCount(mediaDuration, fps) : frames,
        startFrame: durationFrames,
        sourceWidth: Math.max(1, Math.round(Number(source.width) || width)),
        sourceHeight: Math.max(1, Math.round(Number(source.height) || height))
      });
      durationFrames += frames;
    }
    for (i = 0; i < clips.length; i++) {
      if (clips[i].type === "image") {
        clips[i].mediaFrames = durationFrames;
      }
    }

    var fileIds = {};
    var nextFileId = 0;
    var lines = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<!DOCTYPE xmeml>',
      '<xmeml version="5">',
      '  <sequence id="videograph-sequence">',
      '    <name>' + escapeXml(project.name || "VideoGraph Studio Edit") + '</name>',
      '    <duration>' + durationFrames + '</duration>',
      '    <rate><timebase>' + fps + '</timebase><ntsc>FALSE</ntsc></rate>',
      '    <timecode><rate><timebase>' + fps + '</timebase><ntsc>FALSE</ntsc></rate>' +
        '<string>00:00:00:00</string><frame>0</frame><displayformat>NDF</displayformat></timecode>',
      '    <media>',
      '      <video>',
      '        <format><samplecharacteristics><rate><timebase>' + fps +
        '</timebase><ntsc>FALSE</ntsc></rate><width>' + Math.round(width) +
        '</width><height>' + Math.round(height) + '</height></samplecharacteristics></format>',
      '        <track>'
    ];

    for (i = 0; i < clips.length; i++) {
      var clip = clips[i];
      var key = clip.path.toLowerCase();
      var fileId = fileIds[key];
      if (!fileId) {
        fileId = "videograph-file-" + (++nextFileId);
        fileIds[key] = fileId;
      }
      var endFrame = clip.startFrame + clip.frames;
      lines.push(
        '          <clipitem id="videograph-clip-' + (i + 1) + '">',
        '            <masterclipid>' + fileId.replace(/^defined:/, "") + '-master</masterclipid>',
        '            <name>' + escapeXml(clip.name) + '</name>',
        '            <enabled>TRUE</enabled>',
        '            <duration>' + clip.frames + '</duration>',
        '            <rate><timebase>' + fps + '</timebase><ntsc>FALSE</ntsc></rate>',
        '            <start>' + clip.startFrame + '</start>',
        '            <end>' + endFrame + '</end>',
        '            <in>0</in>',
        '            <out>' + clip.frames + '</out>'
      );
      if (fileId && fileId.indexOf("defined:") === 0) {
        lines.push('            <file id="' + fileId.slice(8) + '"/>');
      } else {
        var actualFileId = fileId;
        fileIds[key] = "defined:" + fileId;
        lines.push(
          '            <file id="' + actualFileId + '">',
          '              <name>' + escapeXml(clip.name) + '</name>',
          '              <pathurl>' + escapeXml(fileUrl(clip.path)) + '</pathurl>',
          '              <duration>' + clip.mediaFrames + '</duration>',
          '              <rate><timebase>' + fps + '</timebase><ntsc>FALSE</ntsc></rate>',
          '              <media><video><samplecharacteristics><width>' +
            clip.sourceWidth + '</width><height>' + clip.sourceHeight +
            '</height></samplecharacteristics></video></media>',
          '            </file>'
        );
      }
      lines.push('          </clipitem>');
    }

    lines.push(
      '        </track>',
      '      </video>'
    );

    var music = project.music;
    if (music && isAbsoluteWindowsPath(String(music.path || ""))) {
      var musicDuration = Number(music.duration);
      var audioDuration = Math.min(durationFrames / fps, musicDuration);
      if (isFinite(audioDuration) && audioDuration > 0) {
        var audioFrames = frameCount(audioDuration, fps);
        var audioOut = frameCount(Math.min(audioDuration, musicDuration), fps);
        lines.push(
          '      <audio>',
          '        <numOutputChannels>2</numOutputChannels>',
          '        <format><samplecharacteristics><depth>16</depth><samplerate>48000</samplerate></samplecharacteristics></format>',
          '        <track>',
          '          <clipitem id="videograph-music-clip">',
          '            <name>' + escapeXml(music.name || "Music") + '</name>',
          '            <enabled>TRUE</enabled>',
          '            <duration>' + audioFrames + '</duration>',
          '            <rate><timebase>' + fps + '</timebase><ntsc>FALSE</ntsc></rate>',
          '            <start>0</start><end>' + audioFrames + '</end>',
          '            <in>0</in><out>' + audioOut + '</out>',
          '            <file id="videograph-music-file">',
          '              <name>' + escapeXml(music.name || "Music") + '</name>',
          '              <pathurl>' + escapeXml(fileUrl(music.path)) + '</pathurl>',
          '              <duration>' + audioOut + '</duration>',
          '              <rate><timebase>' + fps + '</timebase><ntsc>FALSE</ntsc></rate>',
          '              <media><audio><samplecharacteristics><depth>16</depth><samplerate>48000</samplerate></samplecharacteristics><channelcount>2</channelcount></audio></media>',
          '            </file>',
          '            <sourcetrack><mediatype>audio</mediatype><trackindex>1</trackindex></sourcetrack>',
          '          </clipitem>',
          '        </track>',
          '      </audio>'
        );
      }
    }

    lines.push(
      '    </media>',
      '  </sequence>',
      '</xmeml>'
    );
    return lines.join("\n");
  }

  return {
    buildXml: buildXml,
    fileUrl: fileUrl
  };
}));
