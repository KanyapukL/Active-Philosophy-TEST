/* ==========================================================================
   QA Pulse — Active Philosophy (Thailand) Co., Ltd.
   Supabase Cloud REST & RPC Client (Zero External Dependencies)
   ========================================================================== */
(function (global) {
  'use strict';

  var SUPABASE_URL = 'https://mgorygldfvonwxfxuykx.supabase.co';
  var SUPABASE_KEY = 'sb_publishable_vdZxiPsGcvp4RkTY4GvQzw_kypsG5Uy';

  function isAvailable() {
    return typeof global.fetch === 'function' && Boolean(SUPABASE_URL && SUPABASE_KEY);
  }

  function request(path, options) {
    if (!isAvailable()) {
      return Promise.reject(new Error('OFFLINE_NO_FETCH'));
    }
    var opts = options || {};
    var headers = {
      'apikey': SUPABASE_KEY,
      'Content-Type': 'application/json'
    };
    if (opts.headers) {
      Object.keys(opts.headers).forEach(function (k) {
        headers[k] = opts.headers[k];
      });
    }
    return global.fetch(SUPABASE_URL + path, {
      method: opts.method || 'GET',
      headers: headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined
    }).then(function (res) {
      return res.text().then(function (txt) {
        var json = null;
        try {
          json = txt ? JSON.parse(txt) : null;
        } catch (e) {
          json = null;
        }
        if (!res.ok) {
          var err = new Error((json && (json.message || json.hint || json.details)) || ('HTTP ' + res.status));
          err.status = res.status;
          err.code = json && json.code;
          throw err;
        }
        return json;
      });
    });
  }

  function rpc(fnName, params) {
    return request('/rest/v1/rpc/' + fnName, {
      method: 'POST',
      body: params || {}
    });
  }

  function login(username, passwordHash) {
    return rpc('qa_login', {
      p_username: username,
      p_password_hash: passwordHash
    });
  }

  function listUsers(actorId) {
    return rpc('qa_list_users', { p_actor_id: actorId });
  }

  function createUser(actorId, userObj) {
    return rpc('qa_create_user', { p_actor_id: actorId, p_user: userObj });
  }

  function updateUser(actorId, userId, patch) {
    return rpc('qa_update_user', { p_actor_id: actorId, p_user_id: userId, p_patch: patch });
  }

  function deleteUser(actorId, userId) {
    return rpc('qa_delete_user', { p_actor_id: actorId, p_user_id: userId });
  }

  function fetchAllData() {
    return Promise.all([
      request('/rest/v1/qa_records?select=id,data&order=updated_at.desc'),
      request('/rest/v1/qa_visits?select=id,data&order=updated_at.desc'),
      request('/rest/v1/qa_audit_logs?select=id,data&order=timestamp.desc&limit=250')
    ]).then(function (results) {
      var records = [];
      var trash = [];
      (results[0] || []).forEach(function (row) {
        var rec = row && row.data;
        if (!rec) return;
        if (rec.deletedAt) {
          trash.push({
            trashType: 'record',
            id: rec.id,
            deletedAt: rec.deletedAt,
            deletedBy: rec.deletedBy || '-',
            deletedByRole: rec.deletedByRole || '-',
            item: rec
          });
        } else {
          records.push(rec);
        }
      });

      var visitRows = results[1] || [];
      var visits = [];
      var meetings = [];
      visitRows.forEach(function (row) {
        var item = row && row.data;
        if (!item) return;
        var isMeeting = (item.recordKind === 'meeting' || String(row.id || '').indexOf('MTG-') === 0);
        if (item.deletedAt) {
          trash.push({
            trashType: isMeeting ? 'meeting' : 'visit',
            id: item.id,
            deletedAt: item.deletedAt,
            deletedBy: item.deletedBy || '-',
            deletedByRole: item.deletedByRole || '-',
            item: item
          });
        } else if (isMeeting) {
          meetings.push(item);
          if (Array.isArray(item.deletedFollowUps)) {
            item.deletedFollowUps.forEach(function (fu) {
              if (!fu) return;
              trash.push({
                trashType: 'followup',
                id: fu.id,
                parentId: item.id,
                parentCompany: item.customerCompany,
                parentTopic: item.meetingTopic,
                deletedAt: fu.deletedAt || item.updatedAt,
                deletedBy: fu.deletedBy || '-',
                deletedByRole: fu.deletedByRole || '-',
                item: fu
              });
            });
          }
        } else {
          visits.push(item);
        }
      });
      return {
        records: records,
        visits: visits,
        meetings: meetings,
        trash: trash,
        auditLogs: (results[2] || []).map(function (row) { return row.data; })
      };
    });
  }

  function upsertRecord(rec) {
    return request('/rest/v1/qa_records?on_conflict=id', {
      method: 'POST',
      headers: { 'Prefer': 'resolution=merge-duplicates,return=minimal' },
      body: {
        id: rec.id,
        customer: rec.customer || '',
        product_name: rec.productName || '',
        status: rec.status || 'Pending',
        tested_at: rec.testedAt || '',
        data: rec,
        updated_at: rec.updatedAt || new Date().toISOString()
      }
    });
  }

  function deleteRecord(id) {
    return request('/rest/v1/qa_records?id=eq.' + encodeURIComponent(id), {
      method: 'DELETE'
    });
  }

  function upsertVisit(visit) {
    return request('/rest/v1/qa_visits?on_conflict=id', {
      method: 'POST',
      headers: { 'Prefer': 'resolution=merge-duplicates,return=minimal' },
      body: {
        id: visit.id,
        visit_date: visit.visitDate || '',
        customer_company: visit.customerCompany || '',
        contact_name: visit.contactName || '',
        status: visit.status || 'Scheduled',
        data: visit,
        updated_at: visit.updatedAt || new Date().toISOString()
      }
    });
  }

  function deleteVisit(id) {
    return request('/rest/v1/qa_visits?id=eq.' + encodeURIComponent(id), {
      method: 'DELETE'
    });
  }

  function upsertMeeting(meeting) {
    var payload = Object.assign({}, meeting, { recordKind: 'meeting' });
    return request('/rest/v1/qa_visits?on_conflict=id', {
      method: 'POST',
      headers: { 'Prefer': 'resolution=merge-duplicates,return=minimal' },
      body: {
        id: meeting.id,
        visit_date: meeting.meetingDate || '',
        customer_company: meeting.customerCompany || '',
        contact_name: meeting.attendees || '',
        status: meeting.status || 'Open',
        data: payload,
        updated_at: meeting.updatedAt || new Date().toISOString()
      }
    });
  }

  function deleteMeeting(id) {
    return request('/rest/v1/qa_visits?id=eq.' + encodeURIComponent(id), {
      method: 'DELETE'
    });
  }

  function clearBusinessTables() {
    return Promise.all([
      request('/rest/v1/qa_records?id=not.is.null', { method: 'DELETE' }),
      request('/rest/v1/qa_visits?id=not.is.null', { method: 'DELETE' })
    ]);
  }

  function insertAuditLog(entry) {
    return request('/rest/v1/qa_audit_logs?on_conflict=id', {
      method: 'POST',
      headers: { 'Prefer': 'resolution=merge-duplicates,return=minimal' },
      body: {
        id: entry.id,
        timestamp: entry.timestamp || new Date().toISOString(),
        actor_name: entry.actorName || '',
        actor_role: entry.actorRole || '',
        action: entry.action || '',
        target_id: entry.targetId || '-',
        summary: entry.summary || '',
        data: entry
      }
    });
  }

  function seedCollectionIfNeeded(seedState) {
    var tasks = [];
    (seedState.records || []).forEach(function (r) { tasks.push(upsertRecord(r)); });
    (seedState.visits || []).forEach(function (v) { tasks.push(upsertVisit(v)); });
    (seedState.meetings || []).forEach(function (m) { tasks.push(upsertMeeting(m)); });
    (seedState.auditLogs || []).forEach(function (l) { tasks.push(insertAuditLog(l)); });
    return Promise.all(tasks);
  }

  global.QACloud = {
    isAvailable: isAvailable,
    login: login,
    listUsers: listUsers,
    createUser: createUser,
    updateUser: updateUser,
    deleteUser: deleteUser,
    fetchAllData: fetchAllData,
    upsertRecord: upsertRecord,
    deleteRecord: deleteRecord,
    upsertVisit: upsertVisit,
    deleteVisit: deleteVisit,
    upsertMeeting: upsertMeeting,
    deleteMeeting: deleteMeeting,
    clearBusinessTables: clearBusinessTables,
    insertAuditLog: insertAuditLog,
    seedCollectionIfNeeded: seedCollectionIfNeeded
  };
})(typeof window !== 'undefined' ? window : globalThis);
