'use strict';

// Pen Age (PAGE): days since the backup insulin pen left the refrigerator,
// from the latest 'Insulin Change' treatment. That day is day 1.
// Display only: it never sends a notification.
function init(ctx) {
  var moment = ctx.moment;
  var translate = ctx.language.translate;
  var levels = ctx.levels;

  var iage = {
    name: 'iage'
    , label: 'Pen Age'
    , pluginType: 'pill-minor'
  };

  iage.getPrefs = function getPrefs(sbx) {
    // IAGE_WARN=26 IAGE_URGENT=28, in days
    return {
      warn: sbx.extendedSettings.warn || 26
      , urgent: sbx.extendedSettings.urgent || 28
    };
  };

  iage.setProperties = function setProperties (sbx) {
    sbx.offerProperty('iage', function setProp ( ) {
      return iage.findLatestTimeChange(sbx);
    });
  };

  iage.findLatestTimeChange = function findLatestTimeChange(sbx) {
    var penInfo = {
      found: false
      , age: 0
      , treatmentDate: null
      , level: levels.NONE
    };

    sbx.data.insulinchangeTreatments?.forEach(function eachTreatment (treatment) {
      if (treatment.mills <= sbx.time && treatment.mills > (penInfo.treatmentDate || 0)) {
        penInfo.found = true;
        penInfo.treatmentDate = treatment.mills;
        penInfo.notes = treatment.notes;
      }
    });

    if (!penInfo.found) {
      return penInfo;
    }

    var now = moment(sbx.time);
    var start = moment(penInfo.treatmentDate);
    penInfo.age = now.diff(start, 'hours');
    // Calendar days, so the count turns at midnight. Rounding absorbs clock changes.
    penInfo.day = Math.round(now.clone().startOf('day').diff(start.clone().startOf('day'), 'days', true)) + 1;
    penInfo.display = 'Day ' + penInfo.day;

    var prefs = iage.getPrefs(sbx);
    if (penInfo.day >= prefs.urgent) {
      penInfo.level = levels.URGENT;
    } else if (penInfo.day >= prefs.warn) {
      penInfo.level = levels.WARN;
    }

    return penInfo;
  };

  iage.updateVisualisation = function updateVisualisation (sbx) {
    var penInfo = sbx.properties.iage;
    var info = [];
    if (penInfo.found) {
      info.push({ label: translate('Changed'), value: new Date(penInfo.treatmentDate).toLocaleString() });
    }
    if (penInfo.notes && penInfo.notes.length > 0) {
      info.push({label: translate('Notes:'), value: penInfo.notes});
    }

    var statusClass = null;
    if (penInfo.level === levels.URGENT) {
      statusClass = 'urgent';
    } else if (penInfo.level === levels.WARN) {
      statusClass = 'warn';
    }
    sbx.pluginBase.updatePillText(iage, {
      value: penInfo.display
      , label: translate('PAGE')
      , info: info
      , pillClass: statusClass
    });
  };

  return iage;
}

module.exports = init;
