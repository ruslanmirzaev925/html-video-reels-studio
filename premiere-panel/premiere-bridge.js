(function () {
  "use strict";

  function getCep() {
    var cep = window.cep;
    if (!window.__adobe_cep__ || !window.__adobe_cep__.evalScript ||
        !cep || !cep.fs || !cep.fs.showSaveDialogEx || !cep.fs.writeFile) {
      throw new Error("Premiere CEP байланыш кызматы жеткиликсиз. Панелди Premiere Pro ичинде ачыңыз.");
    }
    return cep;
  }

  function encodeHostString(value) {
    return JSON.stringify(String(value));
  }

  function saveDialog(title, extension, filename) {
    var cep = getCep();
    var dialog = cep.fs.showSaveDialogEx(title, "", [extension], filename);
    if (!dialog || dialog.err !== 0) {
      throw new Error("Сактоо диалогун ачуу ишке ашкан жок (CEP коду: " +
        (dialog ? dialog.err : "жооп жок") + ").");
    }
    return dialog.data ? String(dialog.data) : "";
  }

  function evalHost(expression) {
    return new Promise(function (resolve, reject) {
      try {
        window.__adobe_cep__.evalScript(expression, function (result) {
          if (!result || result === "EvalScript error.") {
            reject(new Error("Premiere Pro скриптке жооп берген жок."));
            return;
          }
          var data;
          try {
            data = JSON.parse(result);
          } catch (error) {
            reject(new Error("Premiere Pro'дон түшүнүксүз жооп келди: " + result));
            return;
          }
          if (data.error) {
            reject(new Error(data.error));
            return;
          }
          resolve(data);
        });
      } catch (error) {
        reject(error);
      }
    });
  }

  function writeText(path, text) {
    var cep = getCep();
    var result = cep.fs.writeFile(path, text, cep.encoding.UTF8);
    if (!result || result.err !== 0) {
      throw new Error("Файл жазылган жок (CEP коду: " +
        (result ? result.err : "жооп жок") + ").");
    }
  }

  async function writeBlob(path, blob) {
    if (!blob || !blob.size) {
      throw new Error("Экспорттолгон видео бош файл болуп калды.");
    }
    if (blob.size > 512 * 1024 * 1024) {
      throw new Error("Видео 512 MBдан чоң. Сапатын/чечилишин азайтып экспорттоңуз.");
    }
    var nodeRequire = typeof require === "function" ? require :
      (typeof window.require === "function" ? window.require : null);
    if (!nodeRequire) {
      throw new Error("Ири видео файлды жазуучу CEP Node.js кызматы жеткиликсиз.");
    }
    var fs = nodeRequire("fs");
    var BufferType = nodeRequire("buffer").Buffer;
    await new Promise(function (resolve, reject) {
      var stream = fs.createWriteStream(path);
      var settled = false;
      function fail(error) {
        if (settled) return;
        settled = true;
        reject(new Error("Видео дискке жазылган жок: " + error.message));
      }
      stream.on("error", fail);
      stream.on("finish", function () {
        if (settled) return;
        settled = true;
        resolve();
      });
      async function writeChunks() {
        try {
          var chunkSize = 4 * 1024 * 1024;
          for (var offset = 0; offset < blob.size; offset += chunkSize) {
            var bytes = await blob.slice(offset, Math.min(offset + chunkSize, blob.size)).arrayBuffer();
            if (!stream.write(BufferType.from(bytes))) {
              await new Promise(function (drainResolve, drainReject) {
                stream.once("drain", drainResolve);
                stream.once("error", drainReject);
              });
            }
          }
          stream.end();
        } catch (error) {
          stream.destroy();
          fail(error);
        }
      }
      writeChunks();
    });
  }

  function findPoolItem(clip) {
    for (var i = 0; i < state.pool.length; i++) {
      if (state.pool[i].id === clip.imgId) {
        return state.pool[i];
      }
    }
    return null;
  }

  function makeEditableProject() {
    var clips = state.clips.map(function (clip) {
      var item = findPoolItem(clip);
      var source = clip.sourcePath || (item && item.sourcePath) || "";
      var video = clip.type === "video" ? clip.video : null;
      var image = clip.img;
      return {
        name: clip.name,
        mediaName: item ? item.name : clip.name,
        path: source,
        type: clip.type,
        duration: clip.duration,
        mediaDuration: video ? video.duration : clip.duration,
        speed: clip.speed,
        reverse: clip.reverse,
        freeze: clip.freeze,
        loop: clip.loop,
        width: video ? video.videoWidth : (image ? image.naturalWidth : 0),
        height: video ? video.videoHeight : (image ? image.naturalHeight : 0)
      };
    });
    var musicPath = state.music && state.music.sourcePath;
    var musicDuration = musicAudio && Number(musicAudio.duration);
    var music = state.music && state.music.url && isFinite(musicDuration) && musicDuration > 0 ? {
      path: musicPath || "",
      name: state.music.name || "Music",
      duration: musicDuration
    } : null;
    return {
      name: "VideoGraph Studio Edit",
      fps: state.fps,
      width: state.res.w,
      height: state.res.h,
      clips: clips,
      music: music
    };
  }

  async function resolveProjectPaths(project) {
    var names = [];
    project.clips.forEach(function (clip) {
      if (!clip.path) {
        names.push(clip.mediaName || clip.name);
      }
    });
    if (project.music && !project.music.path) {
      names.push(project.music.name);
    }
    if (!names.length) {
      return;
    }
    var resolved = await evalHost(
      "VideoGraphPremiere.resolveMediaPaths(" + encodeHostString(JSON.stringify(names)) + ")"
    );
    function findPath(name) {
      var basename = String(name || "").replace(/\\/g, "/").split("/").pop().toLowerCase();
      var matches = resolved.paths && resolved.paths[basename];
      if (!matches || matches.length === 0) {
        throw new Error("Premiere Project панелинен «" + name + "» файлы табылган жок. Аны Premiere'ге импорттоп, кайра аракет кылыңыз.");
      }
      if (matches.length !== 1) {
        throw new Error("«" + name + "» аттуу бир нече файл табылды. Дубликаттардын атын уникалдуу кылып, кайра жүктөңүз.");
      }
      return matches[0];
    }
    project.clips.forEach(function (clip) {
      if (!clip.path) {
        clip.path = findPath(clip.mediaName || clip.name);
      }
    });
    if (project.music && !project.music.path) {
      project.music.path = findPath(project.music.name);
    }
  }

  async function exportEditable() {
    try {
      if (!state.clips.length) {
        throw new Error("Адегенде медиа кошуп, таймлайнга клип жайгаштырыңыз.");
      }
      if (!confirm(
        "Түзөтүлүүчү Premiere sequence түзүлөт. ВидеоGraph'тагы тексттер, түстөр, эффекттер жана өткөөлдөр толук көчпөйт; негизги клиптер жана жеткиликтүү музыка өзүнчө болот. Улантасызбы?"
      )) {
        return;
      }
      var project = makeEditableProject();
      await resolveProjectPaths(project);
      var xml = window.VideoGraphPremiereXml.buildXml(project);
      var path = saveDialog(
        "Түзөтүлүүчү Premiere таймлайнын сактоо",
        "xml",
        "VideoGraph-Studio-Edit.xml"
      );
      if (!path) {
        return;
      }
      writeText(path, xml);
      toast("XML даяр. Premiere sequence импорттолууда…", "ok");
      var result = await evalHost(
        "VideoGraphPremiere.importEditableXml(" + encodeHostString(path) + ")"
      );
      toast(
        "Түзөтүлүүчү \"" + result.sequenceName +
          "\" sequence ачылды. Эффекттери толук сакталган даяр видео үчүн экинчи экспортту колдонуңуз.",
        "ok"
      );
    } catch (error) {
      toast("Premiere таймлайн экспорт катасы: " + (error.message || error), "err");
    }
  }

  async function exportRendered() {
    if (!state.clips.length) {
      toast("Адегенде медиа кошуп, таймлайнга клип жайгаштырыңыз.", "err");
      return;
    }
    if (!confirm(
      "Даяр видео экспорттолот. Активдүү Premiere sequence болсо, клип учурдагы playhead жериндеги V1 трегине коюлат (ал жердеги клиптин үстүнө жазылышы мүмкүн). Активдүү sequence жок болсо, жаңысын түзөт. Улантасызбы?"
    )) {
      return;
    }

    var cep;
    try {
      cep = getCep();
    } catch (error) {
      toast(error.message || String(error), "err");
      return;
    }

    pause();
    showExportModal();
    try {
      var rendered = await exportOne(state.res.w, state.res.h, function (progress) {
        var percent = Math.round(progress * 100);
        $("exportFill").style.width = percent + "%";
        $("exportPct").textContent = percent + "%";
      });
      hideExportModal();
      if (state.exportCancel) {
        toast("Premiere экспорту жокко чыгарылды.");
        return;
      }
      if (!rendered || !rendered.blob || rendered.blob.size < 1000) {
        throw new Error("Видео рендери бош же жараксыз болду.");
      }
      var path = saveDialog(
        "Premiere үчүн даяр видеону сактоо",
        rendered.ext,
        "VideoGraph-Studio." + rendered.ext
      );
      if (!path) {
        return;
      }
      toast("Видео дискке жазылып, Premiere'ге импорттолууда…", "ok");
      await writeBlob(path, rendered.blob);
      var result = await evalHost(
        "VideoGraphPremiere.importRenderedVideo(" + encodeHostString(path) + ")"
      );
      toast(
        "Даяр видео \"" + result.sequenceName + "\" sequence'ине коюлду. " +
          "Сактоо үчүн Premiere'де Ctrl+S басыңыз.",
        "ok"
      );
    } catch (error) {
      if (state.exporting) {
        hideExportModal();
      }
      toast("Даяр видео экспорт катасы: " + (error.message || error), "err");
    }
  }

  window.videoGraphPremiere = {
    exportEditable: exportEditable,
    exportRendered: exportRendered
  };
}());
