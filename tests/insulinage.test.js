'use strict';

require('should');
const moment = require('moment-timezone');
const helper = require('./inithelper')();
const levels = helper.ctx.levels;

describe('pen age (iage)', function ( ) {
  const ctx = helper.getctx();
  const iage = require('../lib/plugins/insulinage')(ctx);
  const careportal = require('../lib/plugins/careportal')(ctx);
  const NOW = moment('2027-01-18T12:00:00').valueOf();

  function pill (treatments, now) {
    let shown;
    const clientCtx = {
      settings: {}
      , pluginBase: { updatePillText: function (plugin, options) { shown = options; } }
      , language: require('../lib/language')()
    };
    const sbx = require('../lib/sandbox')(ctx).clientInit(clientCtx, now || NOW, { insulinchangeTreatments: treatments });
    iage.setProperties(sbx);
    iage.updateVisualisation(sbx);
    return { shown: shown, props: sbx.properties.iage };
  }

  function daysAgo (days, notes) {
    return { eventType: 'Insulin Change', notes: notes, mills: moment(NOW).subtract(days, 'days').valueOf() };
  }

  it('is offered as Pen Age in settings and the treatment menu', function () {
    iage.label.should.equal('Pen Age');
    careportal.getEventTypes().find(e => e.val === 'Insulin Change').name.should.equal('Pen Age (new pen)');
  });

  it('counts the first day as day 1 and turns at midnight', function () {
    const start = { eventType: 'Insulin Change', mills: moment('2026-12-22T19:00:00').valueOf() };
    pill([start], moment('2026-12-22T23:59:00').valueOf()).shown.value.should.equal('Day 1');
    pill([start], moment('2026-12-23T00:01:00').valueOf()).shown.value.should.equal('Day 2');
    pill([start], moment('2027-01-18T08:00:00').valueOf()).shown.value.should.equal('Day 28');
  });

  it('uses the newest pen and shows its notes', function () {
    const result = pill([daysAgo(1, 'new'), daysAgo(27, 'old')]);
    result.shown.value.should.equal('Day 2');
    result.shown.label.should.equal('PAGE');
    result.shown.info[1].value.should.equal('new');
  });

  it('is plain through day 25, yellow from 26, red from 28', function () {
    pill([daysAgo(24)]).props.level.should.equal(levels.NONE);
    pill([daysAgo(25)]).shown.pillClass.should.equal('warn');
    pill([daysAgo(26)]).shown.pillClass.should.equal('warn');
    pill([daysAgo(27)]).shown.pillClass.should.equal('urgent');
  });

  it('ignores a pen dated in the future and copes with none', function () {
    pill([daysAgo(-1)]).props.found.should.equal(false);
    pill([]).props.found.should.equal(false);
  });

  it('never sends notifications', function () {
    (iage.checkNotifications === undefined).should.equal(true);
  });
});
