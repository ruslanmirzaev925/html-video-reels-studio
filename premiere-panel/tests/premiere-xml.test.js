const assert = require("node:assert/strict");
const test = require("node:test");
const { buildXml } = require("../premiere-xml.js");

function project(overrides) {
  return Object.assign({
    name: "VideoGraph Test",
    fps: 30,
    width: 1080,
    height: 1920,
    clips: [
      {
        name: "party & dance.mp4",
        path: "C:\\Media\\party & dance.mp4",
        type: "video",
        duration: 2,
        mediaDuration: 10,
        speed: 1,
        width: 1920,
        height: 1080
      },
      {
        name: "title card.png",
        path: "C:\\Media\\title card.png",
        type: "image",
        duration: 3,
        mediaDuration: 3,
        width: 1080,
        height: 1920
      }
    ]
  }, overrides || {});
}

test("builds a Premiere sequence with sequential video and still-image clips", () => {
  const xml = buildXml(project());
  assert.match(xml, /<name>VideoGraph Test<\/name>/);
  assert.match(xml, /<duration>150<\/duration>/);
  assert.match(xml, /file:\/\/\/C:\/Media\/party%20%26%20dance\.mp4/);
  assert.match(xml, /<start>60<\/start>/);
  assert.match(xml, /<name>title card\.png<\/name>/);
  assert.match(xml, /<width>1920<\/width><height>1080<\/height>/);
});

test("adds the source music as an audio track when a local path is available", () => {
  const model = project();
  model.music = {
    path: "C:\\Media\\song.wav",
    name: "song.wav",
    duration: 20
  };
  const xml = buildXml(model);
  assert.match(xml, /<audio>/);
  assert.match(xml, /file:\/\/\/C:\/Media\/song\.wav/);
  assert.match(xml, /<name>song\.wav<\/name>/);
});

test("rejects clips without original local source paths", () => {
  const model = project();
  model.clips[0].path = "blob:https://example.invalid/video";
  assert.throws(() => buildXml(model), /жолу табылган жок/);
});

test("directs speed and reverse effects to the rendered export path", () => {
  const model = project();
  model.clips[0].speed = 1.5;
  assert.throws(() => buildXml(model), /даяр видео экспортун колдонуңуз/);
});

test("rejects video segments longer than the original media", () => {
  const model = project();
  model.clips[0].duration = 12;
  assert.throws(() => buildXml(model), /баштапкы видеодон узун/);
});

test("escapes file paths and clip names in XML", () => {
  const xml = buildXml(project({ clips: [project().clips[0]] }));
  assert.match(xml, /party &amp; dance\.mp4/);
  assert.doesNotMatch(xml, /party & dance\.mp4/);
});
