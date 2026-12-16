// ---------------------------------------------------------------------------
// Universal 5-Category App Engine Suite (Pre-Injected)
// Runs inside buildPreviewRuntimeHelpersScript() IIFE with access to:
//   UIHelper, DataHelper, PeerHelper, SoundHelper, EndlockAI, APP_SECRETS
// ---------------------------------------------------------------------------

export const APP_ENGINE_HELPERS_SCRIPT = `
  // Shared App Helper DOM Utilities
  function appEsc(val) {
    return String(val === null || val === undefined ? '' : val).replace(/[<>&"']/g, function(ch) {
      return ch === '<' ? '&lt;' : ch === '>' ? '&gt;' : ch === '&' ? '&amp;' : ch === '"' ? '&quot;' : '&#39;';
    });
  }

  function resolveAppContainer(target) {
    if (!target) return null;
    if (typeof target === 'string') return document.querySelector(target);
    if (target instanceof Node) return target;
    return null;
  }

  function mountAppElement(containerTarget, el) {
    var host = resolveAppContainer(containerTarget);
    if (host && host !== el) {
      host.innerHTML = '';
      host.appendChild(el);
    }
    return el;
  }

  function copyTextSafe(text) {
    var str = String(text || '');
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      return navigator.clipboard.writeText(str).then(function() {
        if (window.UIHelper) window.UIHelper.toast('Copied to clipboard', 'success');
        return true;
      }).catch(function() { return false; });
    }
    try {
      var ta = document.createElement('textarea');
      ta.value = str;
      ta.style.cssText = 'position:fixed;opacity:0;pointer-events:none;';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      if (window.UIHelper) window.UIHelper.toast('Copied to clipboard', 'success');
      return Promise.resolve(true);
    } catch (e) {
      return Promise.resolve(false);
    }
  }

  // -------------------------------------------------------------------------
  // 23) window.BusinessHelper (Kanban, DataTable, BookingCalendar, Invoice)
  // -------------------------------------------------------------------------
  window.BusinessHelper = {
    createKanban: function(containerOrOpts, maybeOpts) {
      var opts = typeof containerOrOpts === 'object' && !(containerOrOpts instanceof Node)
        ? (containerOrOpts || {})
        : Object.assign({ container: containerOrOpts }, maybeOpts || {});
      var columns = Array.isArray(opts.columns) && opts.columns.length
        ? opts.columns
        : [
            { id: 'todo', title: 'To Do', color: '#6366f1' },
            { id: 'in_progress', title: 'In Progress', color: '#f59e0b' },
            { id: 'done', title: 'Done', color: '#10b981' }
          ];
      var cards = Array.isArray(opts.cards) ? opts.cards.map(function(c) { return Object.assign({}, c); }) : [];
      var draggedId = null;

      var wrap = document.createElement('div');
      wrap.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:14px;width:100%;font-family:Inter,system-ui,sans-serif;';

      function moveCard(cardId, targetColId) {
        var card = null;
        for (var i = 0; i < cards.length; i++) {
          if (String(cards[i].id) === String(cardId)) { card = cards[i]; break; }
        }
        if (!card || card.columnId === targetColId) return false;
        var prevCol = card.columnId;
        card.columnId = targetColId;
        render();
        if (window.UIHelper) window.UIHelper.toast('Moved "' + (card.title || 'Card') + '"', 'info');
        if (typeof opts.onMove === 'function') opts.onMove(card, targetColId, prevCol);
        return true;
      }

      function addCard(colId, cardData) {
        var newCard = Object.assign({
          id: 'card_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
          columnId: colId || columns[0].id,
          title: 'New Task',
          tag: 'General'
        }, cardData || {});
        cards.push(newCard);
        render();
        if (typeof opts.onAddCard === 'function') opts.onAddCard(newCard);
        return newCard;
      }

      function openAddModal(colId) {
        if (!window.UIHelper || typeof window.UIHelper.modal !== 'function') return;
        var formWrap = document.createElement('div');
        formWrap.innerHTML =
          '<div style="display:flex;flex-direction:column;gap:10px;">' +
          '<input id="__kb_title__" type="text" placeholder="Card title..." style="padding:9px 12px;border-radius:10px;border:1px solid rgba(255,255,255,0.16);background:rgba(255,255,255,0.06);color:#f8fafc;font-size:13px;" />' +
          '<input id="__kb_tag__" type="text" placeholder="Tag (e.g. High Priority, Lead)" style="padding:9px 12px;border-radius:10px;border:1px solid rgba(255,255,255,0.16);background:rgba(255,255,255,0.06);color:#f8fafc;font-size:13px;" />' +
          '</div>';
        window.UIHelper.modal({
          title: 'Add New Card',
          content: formWrap,
          confirmText: 'Add Card',
          onConfirm: function() {
            var tEl = formWrap.querySelector('#__kb_title__');
            var gEl = formWrap.querySelector('#__kb_tag__');
            var title = (tEl && tEl.value.trim()) || 'Untitled Item';
            var tag = (gEl && gEl.value.trim()) || 'Task';
            addCard(colId, { title: title, tag: tag });
          }
        });
      }

      function render() {
        wrap.innerHTML = '';
        columns.forEach(function(col, colIdx) {
          var colCards = cards.filter(function(c) { return String(c.columnId) === String(col.id); });
          var colEl = document.createElement('div');
          colEl.style.cssText = 'border-radius:16px;padding:14px;background:rgba(15,23,42,0.04);border:1px solid rgba(148,163,184,0.25);display:flex;flex-direction:column;gap:10px;min-height:220px;';
          colEl.ondragover = function(e) { e.preventDefault(); colEl.style.borderColor = col.color || '#6366f1'; };
          colEl.ondragleave = function() { colEl.style.borderColor = 'rgba(148,163,184,0.25)'; };
          colEl.ondrop = function(e) {
            e.preventDefault();
            colEl.style.borderColor = 'rgba(148,163,184,0.25)';
            var id = draggedId || (e.dataTransfer && e.dataTransfer.getData('text/plain'));
            if (id) moveCard(id, col.id);
          };

          var head = document.createElement('div');
          head.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;';
          head.innerHTML =
            '<div style="display:flex;align-items:center;gap:8px;font-size:13px;font-weight:700;">' +
            '<span style="width:9px;height:9px;border-radius:999px;background:' + appEsc(col.color || '#6366f1') + ';"></span>' +
            '<span>' + appEsc(col.title) + '</span>' +
            '<span style="font-size:11px;opacity:0.65;">(' + colCards.length + ')</span>' +
            '</div>';
          var addBtn = document.createElement('button');
          addBtn.type = 'button';
          addBtn.textContent = '+ Add';
          addBtn.style.cssText = 'border:1px solid rgba(148,163,184,0.35);background:transparent;color:inherit;border-radius:8px;padding:3px 8px;font-size:11px;font-weight:600;cursor:pointer;';
          addBtn.onclick = function() { openAddModal(col.id); };
          head.appendChild(addBtn);
          colEl.appendChild(head);

          colCards.forEach(function(card) {
            var cEl = document.createElement('div');
            cEl.draggable = true;
            cEl.style.cssText = 'padding:12px;border-radius:12px;background:#ffffff;border:1px solid rgba(148,163,184,0.28);box-shadow:0 2px 8px rgba(15,23,42,0.05);color:#0f172a;cursor:grab;';
            cEl.ondragstart = function(e) {
              draggedId = String(card.id);
              if (e.dataTransfer) e.dataTransfer.setData('text/plain', draggedId);
            };
            var nextCol = columns[(colIdx + 1) % columns.length];
            cEl.innerHTML =
              (card.tag ? '<span style="display:inline-block;padding:2px 8px;border-radius:999px;background:rgba(99,102,241,0.12);color:#4f46e5;font-size:10px;font-weight:700;margin-bottom:6px;">' + appEsc(card.tag) + '</span>' : '') +
              '<div style="font-size:13px;font-weight:600;line-height:1.4;">' + appEsc(card.title) + '</div>' +
              (card.subtitle || card.value ? '<div style="font-size:11.5px;color:#64748b;margin-top:4px;">' + appEsc(card.subtitle || card.value) + '</div>' : '');

            if (columns.length > 1) {
              var moveBtn = document.createElement('button');
              moveBtn.type = 'button';
              moveBtn.textContent = 'Move → ' + nextCol.title;
              moveBtn.style.cssText = 'margin-top:8px;border:0;background:rgba(15,23,42,0.05);color:#334155;border-radius:6px;padding:3px 7px;font-size:10.5px;font-weight:600;cursor:pointer;';
              moveBtn.onclick = function(ev) { ev.stopPropagation(); moveCard(card.id, nextCol.id); };
              cEl.appendChild(moveBtn);
            }
            colEl.appendChild(cEl);
          });
          wrap.appendChild(colEl);
        });
      }

      render();
      mountAppElement(opts.container, wrap);
      return {
        el: wrap,
        mount: function(t) { return mountAppElement(t, wrap); },
        addCard: addCard,
        moveCard: moveCard,
        getCards: function() { return cards.slice(); }
      };
    },

    createDataTable: function(containerOrOpts, maybeOpts) {
      var opts = typeof containerOrOpts === 'object' && !(containerOrOpts instanceof Node)
        ? (containerOrOpts || {})
        : Object.assign({ container: containerOrOpts }, maybeOpts || {});
      var rows = Array.isArray(opts.rows) ? opts.rows.slice() : [];
      var columns = Array.isArray(opts.columns) && opts.columns.length
        ? opts.columns
        : (rows[0] ? Object.keys(rows[0]).map(function(k) { return { key: k, label: k }; }) : []);
      var query = '';
      var sortKey = '';
      var sortAsc = true;

      var wrap = document.createElement('div');
      wrap.style.cssText = 'width:100%;border-radius:16px;border:1px solid rgba(148,163,184,0.28);background:#ffffff;color:#0f172a;overflow:hidden;font-family:Inter,system-ui,sans-serif;';

      var toolbar = document.createElement('div');
      toolbar.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;padding:12px 14px;border-bottom:1px solid rgba(148,163,184,0.22);background:#f8fafc;';
      var searchInp = document.createElement('input');
      searchInp.type = 'search';
      searchInp.placeholder = 'Search table...';
      searchInp.style.cssText = 'flex:1 1 180px;max-width:300px;padding:7px 11px;border-radius:9px;border:1px solid #cbd5e1;background:#fff;font-size:12.5px;color:#0f172a;';
      if (opts.searchable !== false) {
        searchInp.oninput = function() { query = searchInp.value.toLowerCase().trim(); renderRows(); };
        toolbar.appendChild(searchInp);
      }

      if (opts.exportCSV !== false) {
        var csvBtn = document.createElement('button');
        csvBtn.type = 'button';
        csvBtn.textContent = 'Export CSV';
        csvBtn.style.cssText = 'padding:7px 12px;border-radius:9px;border:1px solid #cbd5e1;background:#fff;color:#0f172a;font-size:12px;font-weight:600;cursor:pointer;';
        csvBtn.onclick = function() {
          if (window.UIHelper) window.UIHelper.exportCSV(opts.filename || 'table-export.csv', getProcessedRows());
        };
        toolbar.appendChild(csvBtn);
      }
      wrap.appendChild(toolbar);

      var tableWrap = document.createElement('div');
      tableWrap.style.cssText = 'overflow-x:auto;';
      var table = document.createElement('table');
      table.style.cssText = 'width:100%;border-collapse:collapse;font-size:12.5px;text-align:left;';
      var thead = document.createElement('thead');
      var tbody = document.createElement('tbody');
      table.appendChild(thead);
      table.appendChild(tbody);
      tableWrap.appendChild(table);
      wrap.appendChild(tableWrap);

      function getProcessedRows() {
        var filtered = rows.filter(function(r) {
          if (!query) return true;
          return columns.some(function(col) {
            var k = col.key || col;
            return String(r && r[k] !== undefined ? r[k] : '').toLowerCase().indexOf(query) !== -1;
          });
        });
        if (sortKey) {
          filtered.sort(function(a, b) {
            var av = a && a[sortKey] !== undefined ? a[sortKey] : '';
            var bv = b && b[sortKey] !== undefined ? b[sortKey] : '';
            var an = Number(av), bn = Number(bv);
            var cmp = (!isNaN(an) && !isNaN(bn) && av !== '' && bv !== '')
              ? (an - bn)
              : String(av).localeCompare(String(bv));
            return sortAsc ? cmp : -cmp;
          });
        }
        return filtered;
      }

      function renderHead() {
        thead.innerHTML = '';
        var tr = document.createElement('tr');
        tr.style.cssText = 'background:#f1f5f9;border-bottom:1px solid #e2e8f0;';
        columns.forEach(function(col) {
          var key = col.key || col;
          var label = col.label || key;
          var th = document.createElement('th');
          th.style.cssText = 'padding:10px 14px;font-weight:700;color:#475569;cursor:pointer;white-space:nowrap;user-select:none;';
          th.textContent = label + (sortKey === key ? (sortAsc ? ' ↑' : ' ↓') : '');
          th.onclick = function() {
            if (sortKey === key) sortAsc = !sortAsc;
            else { sortKey = key; sortAsc = true; }
            renderHead();
            renderRows();
          };
          tr.appendChild(th);
        });
        thead.appendChild(tr);
      }

      function renderRows() {
        tbody.innerHTML = '';
        var list = getProcessedRows();
        if (!list.length) {
          tbody.innerHTML = '<tr><td colspan="' + Math.max(1, columns.length) + '" style="padding:20px;text-align:center;color:#94a3b8;">No matching records</td></tr>';
          return;
        }
        list.forEach(function(r) {
          var tr = document.createElement('tr');
          tr.style.cssText = 'border-bottom:1px solid #f1f5f9;transition:background 120ms ease;';
          tr.onmouseenter = function() { tr.style.background = '#f8fafc'; };
          tr.onmouseleave = function() { tr.style.background = ''; };
          if (typeof opts.onRowClick === 'function') {
            tr.style.cursor = 'pointer';
            tr.onclick = function() { opts.onRowClick(r); };
          }
          columns.forEach(function(col) {
            var key = col.key || col;
            var val = r && r[key] !== undefined ? r[key] : '';
            var td = document.createElement('td');
            td.style.cssText = 'padding:10px 14px;font-variant-numeric:tabular-nums;';
            var lowKey = String(key).toLowerCase();
            var lowVal = String(val).toLowerCase();
            if (lowKey === 'status' || lowVal === 'paid' || lowVal === 'active' || lowVal === 'pending' || lowVal === 'overdue' || lowVal === 'low stock') {
              var bg = (lowVal === 'paid' || lowVal === 'active' || lowVal === 'completed' || lowVal === 'in stock')
                ? '#dcfce7;color:#166534'
                : (lowVal === 'overdue' || lowVal === 'cancelled' || lowVal === 'low stock')
                ? '#fee2e2;color:#991b1b'
                : '#fef3c7;color:#92400e';
              td.innerHTML = '<span style="display:inline-block;padding:2px 9px;border-radius:999px;font-size:11px;font-weight:700;background:' + bg + ';">' + appEsc(val) + '</span>';
            } else if ((lowKey === 'stock' || lowKey === 'qty' || lowKey === 'quantity') && Number(val) <= (opts.lowStockThreshold || 5)) {
              td.innerHTML = '<span style="font-weight:700;color:#dc2626;">' + appEsc(val) + ' (Low)</span>';
            } else {
              td.textContent = String(val);
            }
            tr.appendChild(td);
          });
          tbody.appendChild(tr);
        });
      }

      renderHead();
      renderRows();
      mountAppElement(opts.container, wrap);
      return {
        el: wrap,
        mount: function(t) { return mountAppElement(t, wrap); },
        setRows: function(nextRows) { rows = Array.isArray(nextRows) ? nextRows.slice() : []; renderRows(); },
        getFilteredRows: getProcessedRows
      };
    },

    createBookingCalendar: function(containerOrOpts, maybeOpts) {
      var opts = typeof containerOrOpts === 'object' && !(containerOrOpts instanceof Node)
        ? (containerOrOpts || {})
        : Object.assign({ container: containerOrOpts }, maybeOpts || {});
      var services = Array.isArray(opts.services) && opts.services.length
        ? opts.services
        : [
            { id: 'consult', name: 'Strategy Session', duration: '30 min', price: '$45' },
            { id: 'deep', name: 'Full Consultation', duration: '60 min', price: '$85' }
          ];
      var slots = Array.isArray(opts.slots) && opts.slots.length
        ? opts.slots
        : ['09:00 AM', '10:30 AM', '01:00 PM', '03:00 PM', '04:30 PM'];
      var selectedService = services[0];
      var selectedDate = new Date().toISOString().slice(0, 10);
      var selectedSlot = slots[0];
      var bookings = [];

      var wrap = document.createElement('div');
      wrap.style.cssText = 'border-radius:16px;padding:18px;border:1px solid rgba(148,163,184,0.28);background:#ffffff;color:#0f172a;font-family:Inter,system-ui,sans-serif;display:flex;flex-direction:column;gap:14px;';

      function render() {
        wrap.innerHTML = '';
        var svcRow = document.createElement('div');
        svcRow.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;';
        services.forEach(function(svc) {
          var active = selectedService === svc;
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.style.cssText = 'text-align:left;padding:12px;border-radius:12px;border:1.5px solid ' + (active ? '#4f46e5' : '#e2e8f0') + ';background:' + (active ? '#eef2ff' : '#fff') + ';cursor:pointer;';
          btn.innerHTML = '<div style="font-size:13px;font-weight:700;color:#0f172a;">' + appEsc(svc.name) + '</div>' +
            '<div style="font-size:11.5px;color:#64748b;margin-top:3px;">' + appEsc(svc.duration || '') + (svc.price ? ' • ' + appEsc(svc.price) : '') + '</div>';
          btn.onclick = function() { selectedService = svc; render(); };
          svcRow.appendChild(btn);
        });
        wrap.appendChild(svcRow);

        var dateRow = document.createElement('div');
        dateRow.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;gap:10px;';
        var dateInp = document.createElement('input');
        dateInp.type = 'date';
        dateInp.value = selectedDate;
        dateInp.style.cssText = 'padding:8px 11px;border-radius:10px;border:1px solid #cbd5e1;font-size:12.5px;';
        dateInp.onchange = function() { selectedDate = dateInp.value; };
        dateRow.appendChild(dateInp);

        var nameInp = document.createElement('input');
        nameInp.type = 'text';
        nameInp.placeholder = 'Client name...';
        nameInp.style.cssText = 'flex:1 1 160px;padding:8px 11px;border-radius:10px;border:1px solid #cbd5e1;font-size:12.5px;';
        dateRow.appendChild(nameInp);
        wrap.appendChild(dateRow);

        var slotGrid = document.createElement('div');
        slotGrid.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;';
        slots.forEach(function(slot) {
          var isSel = selectedSlot === slot;
          var sb = document.createElement('button');
          sb.type = 'button';
          sb.textContent = slot;
          sb.style.cssText = 'padding:7px 13px;border-radius:10px;border:1px solid ' + (isSel ? '#4f46e5' : '#cbd5e1') + ';background:' + (isSel ? '#4f46e5' : '#fff') + ';color:' + (isSel ? '#fff' : '#0f172a') + ';font-size:12px;font-weight:600;cursor:pointer;';
          sb.onclick = function() { selectedSlot = slot; render(); };
          slotGrid.appendChild(sb);
        });
        wrap.appendChild(slotGrid);

        var confirmBtn = document.createElement('button');
        confirmBtn.type = 'button';
        confirmBtn.textContent = 'Confirm Booking';
        confirmBtn.style.cssText = 'padding:10px 16px;border-radius:11px;border:0;background:linear-gradient(135deg,#4f46e5,#6366f1);color:#fff;font-size:13px;font-weight:700;cursor:pointer;align-self:flex-start;';
        confirmBtn.onclick = function() {
          var rec = {
            id: 'bk_' + Date.now(),
            service: selectedService.name,
            price: selectedService.price || '',
            date: selectedDate,
            slot: selectedSlot,
            client: nameInp.value.trim() || 'Guest'
          };
          bookings.push(rec);
          if (window.UIHelper) {
            window.UIHelper.toast('Booked ' + rec.service + ' on ' + rec.date + ' at ' + rec.slot, 'success');
          }
          if (typeof opts.onBook === 'function') opts.onBook(rec);
        };
        wrap.appendChild(confirmBtn);
      }

      render();
      mountAppElement(opts.container, wrap);
      return {
        el: wrap,
        mount: function(t) { return mountAppElement(t, wrap); },
        getBookings: function() { return bookings.slice(); }
      };
    },

    createInvoiceSummary: function(containerOrOpts, maybeOpts) {
      var opts = typeof containerOrOpts === 'object' && !(containerOrOpts instanceof Node)
        ? (containerOrOpts || {})
        : Object.assign({ container: containerOrOpts }, maybeOpts || {});
      var items = Array.isArray(opts.items) ? opts.items.slice() : [];
      var taxRate = typeof opts.taxRate === 'number' ? opts.taxRate : 0.08;
      var currency = opts.currency || '$';

      var wrap = document.createElement('div');
      wrap.style.cssText = 'border-radius:16px;padding:18px;border:1px solid rgba(148,163,184,0.28);background:#ffffff;color:#0f172a;font-family:Inter,system-ui,sans-serif;';

      function getTotals() {
        var subtotal = 0, totalCost = 0;
        for (var i = 0; i < items.length; i++) {
          var q = Number(items[i].qty || 1);
          var p = Number(items[i].price || 0);
          var c = Number(items[i].cost || 0);
          subtotal += q * p;
          totalCost += q * c;
        }
        var tax = subtotal * taxRate;
        var total = subtotal + tax;
        return { subtotal: subtotal, tax: tax, total: total, profit: subtotal - totalCost };
      }

      function render() {
        var totals = getTotals();
        var rowsHtml = items.map(function(it) {
          var q = Number(it.qty || 1), p = Number(it.price || 0);
          return '<tr style="border-bottom:1px solid #f1f5f9;">' +
            '<td style="padding:8px 4px;font-weight:600;">' + appEsc(it.name || 'Line Item') + '</td>' +
            '<td style="padding:8px 4px;text-align:right;">' + q + '</td>' +
            '<td style="padding:8px 4px;text-align:right;font-variant-numeric:tabular-nums;">' + appEsc(currency) + p.toFixed(2) + '</td>' +
            '<td style="padding:8px 4px;text-align:right;font-weight:700;font-variant-numeric:tabular-nums;">' + appEsc(currency) + (q * p).toFixed(2) + '</td>' +
            '</tr>';
        }).join('');
        wrap.innerHTML =
          '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;">' +
          '<div><div style="font-size:15px;font-weight:800;">' + appEsc(opts.title || 'Invoice Summary') + '</div>' +
          (opts.invoiceNo ? '<div style="font-size:11.5px;color:#64748b;">#' + appEsc(opts.invoiceNo) + '</div>' : '') + '</div>' +
          '<button type="button" id="__inv_print__" style="padding:7px 12px;border-radius:9px;border:1px solid #cbd5e1;background:#f8fafc;color:#0f172a;font-size:12px;font-weight:600;cursor:pointer;">Print / PDF</button>' +
          '</div>' +
          '<table style="width:100%;border-collapse:collapse;font-size:12.5px;margin-bottom:12px;">' +
          '<thead><tr style="border-bottom:1px solid #e2e8f0;color:#64748b;"><th style="padding:6px 4px;text-align:left;">Item</th><th style="padding:6px 4px;text-align:right;">Qty</th><th style="padding:6px 4px;text-align:right;">Rate</th><th style="padding:6px 4px;text-align:right;">Amount</th></tr></thead>' +
          '<tbody>' + (rowsHtml || '<tr><td colspan="4" style="padding:12px;text-align:center;color:#94a3b8;">No items yet</td></tr>') + '</tbody></table>' +
          '<div style="border-top:1px solid #e2e8f0;padding-top:10px;display:flex;flex-direction:column;gap:4px;font-size:12.5px;font-variant-numeric:tabular-nums;">' +
          '<div style="display:flex;justify-content:space-between;"><span style="color:#64748b;">Subtotal</span><span>' + appEsc(currency) + totals.subtotal.toFixed(2) + '</span></div>' +
          '<div style="display:flex;justify-content:space-between;"><span style="color:#64748b;">Tax (' + Math.round(taxRate * 100) + '%)</span><span>' + appEsc(currency) + totals.tax.toFixed(2) + '</span></div>' +
          '<div style="display:flex;justify-content:space-between;font-size:15px;font-weight:800;margin-top:4px;"><span>Total</span><span style="color:#4f46e5;">' + appEsc(currency) + totals.total.toFixed(2) + '</span></div>' +
          '</div>';
        var pb = wrap.querySelector('#__inv_print__');
        if (pb) pb.onclick = function() { try { window.print(); } catch (e) {} };
      }

      render();
      mountAppElement(opts.container, wrap);
      return {
        el: wrap,
        mount: function(t) { return mountAppElement(t, wrap); },
        setItems: function(next) { items = Array.isArray(next) ? next.slice() : []; render(); },
        getTotals: getTotals
      };
    }
  };

  // -------------------------------------------------------------------------
  // 24) window.AIToolHelper (Generator Forms, Flashcards & Multiple-Choice Quiz)
  // -------------------------------------------------------------------------
  window.AIToolHelper = {
    createFlashcardsAndQuiz: function(itemsOrOpts, maybeOpts) {
      var opts = Array.isArray(itemsOrOpts)
        ? Object.assign({ items: itemsOrOpts }, maybeOpts || {})
        : (itemsOrOpts || {});
      var items = Array.isArray(opts.items) && opts.items.length
        ? opts.items
        : [
            { front: 'What is HTTP 200?', back: 'OK — the request succeeded.', choices: ['OK — request succeeded', 'Not Found', 'Server Error'], answerIndex: 0 }
          ];
      var mode = opts.defaultMode || 'flashcards';
      var cardIdx = 0;
      var flipped = false;
      var quizIdx = 0;
      var quizScore = 0;
      var picked = -1;

      var wrap = document.createElement('div');
      wrap.style.cssText = 'border-radius:16px;padding:18px;border:1px solid rgba(148,163,184,0.28);background:#ffffff;color:#0f172a;font-family:Inter,system-ui,sans-serif;';

      function render() {
        wrap.innerHTML = '';
        var tabs = document.createElement('div');
        tabs.style.cssText = 'display:flex;gap:8px;margin-bottom:14px;';
        ['flashcards', 'quiz'].forEach(function(m) {
          var b = document.createElement('button');
          b.type = 'button';
          b.textContent = m === 'flashcards' ? 'Flashcards (' + items.length + ')' : 'Quiz Mode';
          b.style.cssText = 'padding:7px 14px;border-radius:10px;border:1px solid ' + (mode === m ? '#4f46e5' : '#e2e8f0') + ';background:' + (mode === m ? '#4f46e5' : '#f8fafc') + ';color:' + (mode === m ? '#fff' : '#334155') + ';font-size:12px;font-weight:700;cursor:pointer;';
          b.onclick = function() { mode = m; flipped = false; picked = -1; render(); };
          tabs.appendChild(b);
        });
        wrap.appendChild(tabs);

        if (mode === 'flashcards') {
          var cur = items[cardIdx] || {};
          var stage = document.createElement('div');
          stage.style.cssText = 'perspective:900px;cursor:pointer;margin-bottom:12px;';
          var inner = document.createElement('div');
          inner.style.cssText = 'position:relative;min-height:150px;border-radius:14px;padding:24px;display:flex;align-items:center;justify-content:center;text-align:center;font-size:16px;font-weight:700;transition:transform 380ms ease;transform-style:preserve-3d;background:' + (flipped ? 'linear-gradient(135deg,#0f172a,#1e293b);color:#f8fafc;' : 'linear-gradient(135deg,#eef2ff,#f8fafc);color:#0f172a;border:1px solid #c7d2fe;');
          inner.innerHTML = '<div><div style="font-size:10px;text-transform:uppercase;letter-spacing:0.08em;opacity:0.65;margin-bottom:8px;">' + (flipped ? 'Answer (Click to flip)' : 'Prompt ' + (cardIdx + 1) + ' / ' + items.length) + '</div><div>' + appEsc(flipped ? (cur.back || cur.answer || '') : (cur.front || cur.question || '')) + '</div></div>';
          stage.onclick = function() { flipped = !flipped; render(); };
          stage.appendChild(inner);
          wrap.appendChild(stage);

          var nav = document.createElement('div');
          nav.style.cssText = 'display:flex;justify-content:space-between;gap:8px;';
          var prevB = document.createElement('button');
          prevB.type = 'button';
          prevB.textContent = '← Prev';
          prevB.style.cssText = 'padding:7px 14px;border-radius:9px;border:1px solid #cbd5e1;background:#fff;font-size:12px;font-weight:600;cursor:pointer;';
          prevB.onclick = function() { cardIdx = (cardIdx - 1 + items.length) % items.length; flipped = false; render(); };
          var nextB = document.createElement('button');
          nextB.type = 'button';
          nextB.textContent = 'Next →';
          nextB.style.cssText = 'padding:7px 14px;border-radius:9px;border:0;background:#4f46e5;color:#fff;font-size:12px;font-weight:600;cursor:pointer;';
          nextB.onclick = function() { cardIdx = (cardIdx + 1) % items.length; flipped = false; render(); };
          nav.appendChild(prevB);
          nav.appendChild(nextB);
          wrap.appendChild(nav);
        } else {
          if (quizIdx >= items.length) {
            var doneEl = document.createElement('div');
            doneEl.style.cssText = 'text-align:center;padding:20px;';
            doneEl.innerHTML = '<div style="font-size:20px;font-weight:800;margin-bottom:6px;">Score: ' + quizScore + ' / ' + items.length + '</div><div style="font-size:13px;color:#64748b;margin-bottom:12px;">Great study session!</div>';
            var retryB = document.createElement('button');
            retryB.type = 'button';
            retryB.textContent = 'Restart Quiz';
            retryB.style.cssText = 'padding:8px 16px;border-radius:10px;border:0;background:#4f46e5;color:#fff;font-size:12.5px;font-weight:700;cursor:pointer;';
            retryB.onclick = function() { quizIdx = 0; quizScore = 0; picked = -1; render(); };
            doneEl.appendChild(retryB);
            wrap.appendChild(doneEl);
            return;
          }
          var q = items[quizIdx];
          var choices = Array.isArray(q.choices) && q.choices.length ? q.choices : [q.back || q.answer || 'Correct', 'Alternative A', 'Alternative B'];
          var ansIdx = typeof q.answerIndex === 'number' ? q.answerIndex : 0;
          var qHead = document.createElement('div');
          qHead.style.cssText = 'font-size:14.5px;font-weight:700;margin-bottom:12px;';
          qHead.textContent = 'Q' + (quizIdx + 1) + ': ' + (q.question || q.front || '');
          wrap.appendChild(qHead);

          choices.forEach(function(ch, idx) {
            var cb = document.createElement('button');
            cb.type = 'button';
            cb.textContent = ch;
            var bg = '#fff', bd = '#cbd5e1', col = '#0f172a';
            if (picked !== -1) {
              if (idx === ansIdx) { bg = '#dcfce7'; bd = '#22c55e'; col = '#166534'; }
              else if (idx === picked) { bg = '#fee2e2'; bd = '#ef4444'; col = '#991b1b'; }
            }
            cb.style.cssText = 'display:block;width:100%;text-align:left;margin-bottom:8px;padding:10px 13px;border-radius:10px;border:1.5px solid ' + bd + ';background:' + bg + ';color:' + col + ';font-size:12.5px;font-weight:600;cursor:pointer;';
            cb.onclick = function() {
              if (picked !== -1) return;
              picked = idx;
              if (idx === ansIdx) { quizScore++; if (window.SoundHelper) window.SoundHelper.play('coin'); }
              else if (window.SoundHelper) window.SoundHelper.play('hit', { volume: 0.08 });
              render();
              setTimeout(function() { quizIdx++; picked = -1; render(); }, 900);
            };
            wrap.appendChild(cb);
          });
        }
      }

      render();
      mountAppElement(opts.container, wrap);
      return {
        el: wrap,
        mount: function(t) { return mountAppElement(t, wrap); },
        setItems: function(next) { items = Array.isArray(next) ? next : []; cardIdx = 0; quizIdx = 0; quizScore = 0; flipped = false; render(); }
      };
    },

    createGeneratorForm: function(opts) {
      opts = opts || {};
      var fields = Array.isArray(opts.fields) && opts.fields.length
        ? opts.fields
        : [{ name: 'topic', label: 'Topic or Input', type: 'textarea', placeholder: 'Enter details...' }];
      var lastRawResult = '';

      var wrap = document.createElement('div');
      wrap.style.cssText = 'border-radius:16px;padding:18px;border:1px solid rgba(148,163,184,0.28);background:#ffffff;color:#0f172a;font-family:Inter,system-ui,sans-serif;display:flex;flex-direction:column;gap:14px;';

      var form = document.createElement('form');
      form.style.cssText = 'display:flex;flex-direction:column;gap:10px;';
      var inputMap = {};

      fields.forEach(function(f) {
        var row = document.createElement('label');
        row.style.cssText = 'display:flex;flex-direction:column;gap:5px;font-size:12px;font-weight:600;color:#334155;';
        row.textContent = f.label || f.name;
        var inp;
        if (f.type === 'textarea') {
          inp = document.createElement('textarea');
          inp.rows = f.rows || 3;
        } else if (f.type === 'select' && Array.isArray(f.options)) {
          inp = document.createElement('select');
          f.options.forEach(function(o) {
            var opt = document.createElement('option');
            opt.value = o; opt.textContent = o;
            inp.appendChild(opt);
          });
        } else {
          inp = document.createElement('input');
          inp.type = f.type || 'text';
        }
        inp.placeholder = f.placeholder || '';
        if (f.value !== undefined) inp.value = String(f.value);
        inp.style.cssText = 'padding:9px 11px;border-radius:10px;border:1px solid #cbd5e1;font-size:13px;color:#0f172a;background:#fff;font-family:inherit;';
        row.appendChild(inp);
        form.appendChild(row);
        inputMap[f.name] = inp;
      });

      var submitBtn = document.createElement('button');
      submitBtn.type = 'submit';
      submitBtn.textContent = opts.submitText || 'Generate with AI';
      submitBtn.style.cssText = 'padding:10px 16px;border-radius:11px;border:0;background:linear-gradient(135deg,#4f46e5,#6366f1);color:#fff;font-size:13px;font-weight:700;cursor:pointer;align-self:flex-start;';
      form.appendChild(submitBtn);
      wrap.appendChild(form);

      var outWrap = document.createElement('div');
      outWrap.style.cssText = 'display:none;border-top:1px solid #e2e8f0;padding-top:14px;';
      var outBar = document.createElement('div');
      outBar.style.cssText = 'display:flex;justify-content:flex-end;gap:8px;margin-bottom:10px;';
      var copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.textContent = 'Copy';
      copyBtn.style.cssText = 'padding:5px 10px;border-radius:8px;border:1px solid #cbd5e1;background:#f8fafc;font-size:11.5px;font-weight:600;cursor:pointer;';
      copyBtn.onclick = function() { copyTextSafe(lastRawResult); };
      var printBtn = document.createElement('button');
      printBtn.type = 'button';
      printBtn.textContent = 'Print / PDF';
      printBtn.style.cssText = 'padding:5px 10px;border-radius:8px;border:1px solid #cbd5e1;background:#f8fafc;font-size:11.5px;font-weight:600;cursor:pointer;';
      printBtn.onclick = function() { try { window.print(); } catch (e) {} };
      outBar.appendChild(copyBtn);
      outBar.appendChild(printBtn);
      var outBody = document.createElement('div');
      outWrap.appendChild(outBar);
      outWrap.appendChild(outBody);
      wrap.appendChild(outWrap);

      function renderResult(raw) {
        lastRawResult = String(raw || '');
        outWrap.style.display = 'block';
        outBody.innerHTML = '';
        var fmt = (opts.outputFormat || 'markdown').toLowerCase();
        if (fmt === 'quiz') {
          try {
            var parsed = JSON.parse(lastRawResult.replace(/^\\u0060{3}json|\\u0060{3}$/gi, '').trim());
            if (Array.isArray(parsed)) {
              window.AIToolHelper.createFlashcardsAndQuiz(parsed, { container: outBody, defaultMode: 'quiz' });
              return;
            }
          } catch (e) {}
        }
        if (window.ProductivityHelper && typeof window.ProductivityHelper.createMarkdownViewer === 'function') {
          outBody.innerHTML = window.ProductivityHelper.createMarkdownViewer(lastRawResult);
        } else {
          outBody.textContent = lastRawResult;
        }
      }

      form.onsubmit = async function(e) {
        e.preventDefault();
        var summaryLines = [];
        var values = {};
        Object.keys(inputMap).forEach(function(k) {
          values[k] = inputMap[k].value;
          summaryLines.push(k + ': ' + inputMap[k].value);
        });
        submitBtn.disabled = true;
        submitBtn.textContent = 'Generating...';
        outWrap.style.display = 'block';
        outBody.innerHTML = '<div style="height:64px;border-radius:12px;background:linear-gradient(90deg,#f1f5f9,#e2e8f0,#f1f5f9);"></div>';
        try {
          var promptText = summaryLines.join('\\n');
          var reply = await window.EndlockAI.ask(promptText, { system: opts.systemPrompt || '' });
          renderResult(reply);
          if (typeof opts.onResult === 'function') opts.onResult(reply, values);
        } catch (err) {
          outBody.innerHTML = '<div style="color:#dc2626;font-size:12.5px;">' + appEsc(err && err.message ? err.message : 'Generation failed') + '</div>';
        } finally {
          submitBtn.disabled = false;
          submitBtn.textContent = opts.submitText || 'Generate with AI';
        }
      };

      mountAppElement(opts.container, wrap);
      return {
        el: wrap,
        mount: function(t) { return mountAppElement(t, wrap); },
        setResult: renderResult
      };
    }
  };

  // -------------------------------------------------------------------------
  // 25) window.CommerceHelper (Slide-Out Cart Drawer & Filterable Catalog)
  // -------------------------------------------------------------------------
  window.CommerceHelper = {
    createCart: function(opts) {
      opts = opts || {};
      var currency = opts.currency || '$';
      var promos = Object.assign({ SAVE10: 0.10, VIP20: 0.20 }, opts.promoCodes || {});
      var items = [];
      var activePromo = '';
      var discountPct = 0;

      var backdrop = document.createElement('div');
      backdrop.style.cssText = 'position:fixed;inset:0;z-index:2147483620;background:rgba(2,6,23,0.5);backdrop-filter:blur(4px);display:none;justify-content:flex-end;font-family:Inter,system-ui,sans-serif;';
      var drawer = document.createElement('div');
      drawer.style.cssText = 'width:min(390px,100%);height:100%;background:#ffffff;color:#0f172a;display:flex;flex-direction:column;box-shadow:-12px 0 36px rgba(0,0,0,0.2);';
      backdrop.appendChild(drawer);
      backdrop.onclick = function(e) { if (e.target === backdrop) close(); };
      (document.body || document.documentElement).appendChild(backdrop);

      function getTotals() {
        var sub = 0, count = 0;
        for (var i = 0; i < items.length; i++) {
          sub += Number(items[i].price || 0) * Number(items[i].qty || 1);
          count += Number(items[i].qty || 1);
        }
        var discount = sub * discountPct;
        return { subtotal: sub, discount: discount, total: Math.max(0, sub - discount), count: count };
      }

      function addItem(item) {
        if (!item) return items;
        var key = String(item.id || item.name) + '::' + String(item.variant || '');
        var existing = items.find(function(x) { return x._key === key; });
        if (existing) existing.qty += (item.qty || 1);
        else items.push(Object.assign({ qty: 1 }, item, { _key: key }));
        render();
        if (window.UIHelper) window.UIHelper.toast('Added ' + (item.name || 'item') + ' to cart', 'success');
        return items;
      }

      function updateQty(keyOrId, delta) {
        for (var i = items.length - 1; i >= 0; i--) {
          if (items[i]._key === keyOrId || String(items[i].id) === String(keyOrId)) {
            items[i].qty += delta;
            if (items[i].qty <= 0) items.splice(i, 1);
            break;
          }
        }
        render();
      }

      function applyPromo(code) {
        var clean = String(code || '').trim().toUpperCase();
        if (promos[clean]) {
          activePromo = clean;
          discountPct = Number(promos[clean]);
          render();
          if (window.UIHelper) window.UIHelper.toast('Promo ' + clean + ' applied!', 'success');
          return true;
        }
        if (window.UIHelper) window.UIHelper.toast('Invalid promo code (try SAVE10)', 'warning');
        return false;
      }

      function render() {
        var totals = getTotals();
        var listHtml = items.map(function(it) {
          return '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 0;border-bottom:1px solid #f1f5f9;">' +
            '<div style="min-width:0;"><div style="font-size:13px;font-weight:700;">' + appEsc(it.name) + '</div>' +
            (it.variant ? '<div style="font-size:11px;color:#64748b;">' + appEsc(it.variant) + '</div>' : '') +
            '<div style="font-size:12px;color:#4f46e5;font-weight:700;">' + appEsc(currency) + Number(it.price || 0).toFixed(2) + '</div></div>' +
            '<div style="display:flex;align-items:center;gap:6px;">' +
            '<button type="button" data-dec="' + appEsc(it._key) + '" style="width:26px;height:26px;border-radius:7px;border:1px solid #cbd5e1;background:#fff;cursor:pointer;">-</button>' +
            '<span style="font-size:12.5px;font-weight:700;min-width:18px;text-align:center;">' + it.qty + '</span>' +
            '<button type="button" data-inc="' + appEsc(it._key) + '" style="width:26px;height:26px;border-radius:7px;border:1px solid #cbd5e1;background:#fff;cursor:pointer;">+</button>' +
            '</div></div>';
        }).join('');

        drawer.innerHTML =
          '<div style="display:flex;align-items:center;justify-content:space-between;padding:16px 18px;border-bottom:1px solid #e2e8f0;">' +
          '<div style="font-size:16px;font-weight:800;">Your Cart (' + totals.count + ')</div>' +
          '<button type="button" id="__cart_close__" style="border:0;background:#f1f5f9;width:30px;height:30px;border-radius:8px;font-size:18px;cursor:pointer;">×</button></div>' +
          '<div style="flex:1;overflow-y:auto;padding:14px 18px;">' + (listHtml || '<div style="text-align:center;color:#94a3b8;padding:36px 0;">Your cart is empty</div>') + '</div>' +
          '<div style="padding:16px 18px;border-top:1px solid #e2e8f0;background:#f8fafc;">' +
          '<div style="display:flex;gap:6px;margin-bottom:10px;"><input id="__cart_promo__" type="text" value="' + appEsc(activePromo) + '" placeholder="Promo code (SAVE10)" style="flex:1;padding:7px 10px;border-radius:9px;border:1px solid #cbd5e1;font-size:12px;" />' +
          '<button type="button" id="__cart_apply__" style="padding:7px 12px;border-radius:9px;border:1px solid #cbd5e1;background:#fff;font-size:12px;font-weight:700;cursor:pointer;">Apply</button></div>' +
          '<div style="display:flex;justify-content:space-between;font-size:14px;font-weight:800;margin-bottom:10px;"><span>Total</span><span>' + appEsc(currency) + totals.total.toFixed(2) + '</span></div>' +
          '<button type="button" id="__cart_checkout__" style="width:100%;padding:11px;border-radius:11px;border:0;background:linear-gradient(135deg,#4f46e5,#6366f1);color:#fff;font-size:13.5px;font-weight:700;cursor:pointer;">Checkout Now</button>' +
          '</div>';

        drawer.querySelectorAll('[data-dec]').forEach(function(b) {
          b.onclick = function() { updateQty(b.getAttribute('data-dec'), -1); };
        });
        drawer.querySelectorAll('[data-inc]').forEach(function(b) {
          b.onclick = function() { updateQty(b.getAttribute('data-inc'), 1); };
        });
        var cb = drawer.querySelector('#__cart_close__');
        if (cb) cb.onclick = close;
        var ab = drawer.querySelector('#__cart_apply__');
        if (ab) ab.onclick = function() {
          var pi = drawer.querySelector('#__cart_promo__');
          applyPromo(pi ? pi.value : '');
        };
        var chb = drawer.querySelector('#__cart_checkout__');
        if (chb) chb.onclick = function() {
          if (!items.length) return;
          var stripeUrl = opts.stripeCheckoutUrl || (window.APP_SECRETS && window.APP_SECRETS.STRIPE_PAYMENT_LINK);
          if (stripeUrl) {
            window.open(stripeUrl, '_blank', 'noopener,noreferrer');
            return;
          }
          if (typeof opts.onCheckout === 'function') opts.onCheckout(items.slice(), getTotals());
          else if (window.UIHelper) {
            window.UIHelper.modal({
              title: 'Order Confirmed',
              content: 'Thank you for your order of ' + totals.count + ' item(s) totaling ' + currency + totals.total.toFixed(2) + '!',
              confirmText: 'Done',
              onConfirm: function() { items = []; render(); close(); }
            });
          }
        };
      }

      function open() { render(); backdrop.style.display = 'flex'; }
      function close() { backdrop.style.display = 'none'; }

      return {
        open: open,
        close: close,
        toggle: function() { if (backdrop.style.display === 'flex') close(); else open(); },
        addItem: addItem,
        updateQty: updateQty,
        applyPromo: applyPromo,
        getItems: function() { return items.slice(); },
        getTotals: getTotals
      };
    },

    createFilterCatalog: function(containerOrOpts, maybeOpts) {
      var opts = typeof containerOrOpts === 'object' && !(containerOrOpts instanceof Node)
        ? (containerOrOpts || {})
        : Object.assign({ container: containerOrOpts }, maybeOpts || {});
      var items = Array.isArray(opts.items) ? opts.items.slice() : [];
      var cats = Array.isArray(opts.categories) && opts.categories.length
        ? opts.categories
        : ['All'].concat(items.map(function(i) { return i.category; }).filter(function(v, i, a) { return v && a.indexOf(v) === i; }));
      var activeCat = cats[0] || 'All';
      var query = '';
      var favs = Object.create(null);

      var wrap = document.createElement('div');
      wrap.style.cssText = 'width:100%;font-family:Inter,system-ui,sans-serif;display:flex;flex-direction:column;gap:14px;';

      function render() {
        wrap.innerHTML = '';
        var bar = document.createElement('div');
        bar.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;';
        var tabRow = document.createElement('div');
        tabRow.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;';
        cats.forEach(function(c) {
          var b = document.createElement('button');
          b.type = 'button';
          b.textContent = c;
          b.style.cssText = 'padding:6px 13px;border-radius:999px;border:1px solid ' + (activeCat === c ? '#4f46e5' : '#cbd5e1') + ';background:' + (activeCat === c ? '#4f46e5' : '#fff') + ';color:' + (activeCat === c ? '#fff' : '#334155') + ';font-size:12px;font-weight:700;cursor:pointer;';
          b.onclick = function() { activeCat = c; render(); };
          tabRow.appendChild(b);
        });
        bar.appendChild(tabRow);

        var sInp = document.createElement('input');
        sInp.type = 'search';
        sInp.value = query;
        sInp.placeholder = 'Search items...';
        sInp.style.cssText = 'padding:7px 12px;border-radius:10px;border:1px solid #cbd5e1;font-size:12.5px;min-width:200px;';
        sInp.oninput = function() { query = sInp.value; renderGrid(); };
        bar.appendChild(sInp);
        wrap.appendChild(bar);

        var grid = document.createElement('div');
        grid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:14px;';
        wrap.appendChild(grid);

        function renderGrid() {
          grid.innerHTML = '';
          var q = query.toLowerCase().trim();
          var list = items.filter(function(it) {
            if (activeCat !== 'All' && it.category !== activeCat) return false;
            if (q && String(it.name || '').toLowerCase().indexOf(q) === -1 && String(it.description || '').toLowerCase().indexOf(q) === -1) return false;
            return true;
          });
          list.forEach(function(it) {
            var card = document.createElement('div');
            card.style.cssText = 'border-radius:14px;padding:14px;border:1px solid #e2e8f0;background:#fff;color:#0f172a;display:flex;flex-direction:column;gap:8px;box-shadow:0 2px 10px rgba(15,23,42,0.04);';
            card.innerHTML =
              '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">' +
              '<div style="font-size:14px;font-weight:700;">' + appEsc(it.name) + '</div>' +
              (opts.showBookmarks !== false ? '<button type="button" data-fav="1" style="border:0;background:transparent;font-size:15px;cursor:pointer;">' + (favs[it.id || it.name] ? '★' : '☆') + '</button>' : '') +
              '</div>' +
              (it.description ? '<div style="font-size:12px;color:#64748b;line-height:1.45;">' + appEsc(it.description) + '</div>' : '') +
              '<div style="margin-top:auto;display:flex;align-items:center;justify-content:space-between;padding-top:8px;">' +
              '<span style="font-size:14px;font-weight:800;color:#4f46e5;">' + appEsc(opts.currency || '$') + Number(it.price || 0).toFixed(2) + '</span>' +
              '<button type="button" data-add="1" style="padding:6px 12px;border-radius:9px;border:0;background:#0f172a;color:#fff;font-size:11.5px;font-weight:700;cursor:pointer;">Add</button>' +
              '</div>';
            var fb = card.querySelector('[data-fav]');
            if (fb) fb.onclick = function() {
              var k = it.id || it.name;
              favs[k] = !favs[k];
              renderGrid();
            };
            var ab = card.querySelector('[data-add]');
            if (ab) ab.onclick = function() {
              if (typeof opts.onAddToCart === 'function') opts.onAddToCart(it);
              else if (window.UIHelper) window.UIHelper.toast('Selected ' + it.name, 'success');
            };
            grid.appendChild(card);
          });
        }
        renderGrid();
      }

      render();
      mountAppElement(opts.container, wrap);
      return {
        el: wrap,
        mount: function(t) { return mountAppElement(t, wrap); },
        setItems: function(next) { items = Array.isArray(next) ? next.slice() : []; render(); },
        getFavorites: function() { return Object.keys(favs).filter(function(k) { return favs[k]; }); }
      };
    }
  };

  // -------------------------------------------------------------------------
  // 26) window.ProductivityHelper (Pomodoro, Habit Grid, Markdown Viewer)
  // -------------------------------------------------------------------------
  window.ProductivityHelper = {
    createPomodoro: function(containerOrOpts, maybeOpts) {
      var opts = typeof containerOrOpts === 'object' && !(containerOrOpts instanceof Node)
        ? (containerOrOpts || {})
        : Object.assign({ container: containerOrOpts }, maybeOpts || {});
      var workSec = Math.round((opts.workMin || 25) * 60);
      var breakSec = Math.round((opts.breakMin || 5) * 60);
      var mode = 'work';
      var remaining = workSec;
      var sessions = 0;
      var timerId = 0;

      var wrap = document.createElement('div');
      wrap.style.cssText = 'border-radius:16px;padding:20px;border:1px solid #e2e8f0;background:#ffffff;color:#0f172a;text-align:center;font-family:Inter,system-ui,sans-serif;';

      function render() {
        var total = mode === 'work' ? workSec : breakSec;
        var mins = Math.floor(remaining / 60);
        var secs = remaining % 60;
        var circ = 2 * Math.PI * 54;
        var offset = circ * (1 - remaining / Math.max(1, total));
        wrap.innerHTML =
          '<div style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#4f46e5;margin-bottom:10px;">' + (mode === 'work' ? 'Focus Session' : 'Short Break') + ' • Sessions: ' + sessions + '</div>' +
          '<svg width="132" height="132" viewBox="0 0 132 132" style="margin:0 auto 12px;display:block;">' +
          '<circle cx="66" cy="66" r="54" fill="none" stroke="#e2e8f0" stroke-width="8"></circle>' +
          '<circle cx="66" cy="66" r="54" fill="none" stroke="' + (mode === 'work' ? '#4f46e5' : '#10b981') + '" stroke-width="8" stroke-linecap="round" stroke-dasharray="' + circ.toFixed(1) + '" stroke-dashoffset="' + offset.toFixed(1) + '" transform="rotate(-90 66 66)"></circle>' +
          '<text x="66" y="72" text-anchor="middle" font-size="24" font-weight="800" fill="#0f172a">' + (mins < 10 ? '0' : '') + mins + ':' + (secs < 10 ? '0' : '') + secs + '</text></svg>' +
          '<div style="display:flex;justify-content:center;gap:8px;">' +
          '<button type="button" id="__pomo_toggle__" style="padding:8px 18px;border-radius:10px;border:0;background:#4f46e5;color:#fff;font-size:12.5px;font-weight:700;cursor:pointer;">' + (timerId ? 'Pause' : 'Start') + '</button>' +
          '<button type="button" id="__pomo_reset__" style="padding:8px 14px;border-radius:10px;border:1px solid #cbd5e1;background:#fff;font-size:12.5px;font-weight:600;cursor:pointer;">Reset</button></div>';
        var tb = wrap.querySelector('#__pomo_toggle__');
        if (tb) tb.onclick = function() { if (timerId) pause(); else start(); };
        var rb = wrap.querySelector('#__pomo_reset__');
        if (rb) rb.onclick = reset;
      }

      function start() {
        if (timerId) return;
        timerId = setInterval(function() {
          remaining--;
          if (remaining <= 0) {
            if (window.SoundHelper) window.SoundHelper.play('win');
            if (mode === 'work') { sessions++; mode = 'break'; remaining = breakSec; }
            else { mode = 'work'; remaining = workSec; }
            if (typeof opts.onComplete === 'function') opts.onComplete(sessions, mode);
          }
          render();
        }, 1000);
        render();
      }
      function pause() { if (timerId) { clearInterval(timerId); timerId = 0; } render(); }
      function reset() { pause(); remaining = mode === 'work' ? workSec : breakSec; render(); }

      render();
      mountAppElement(opts.container, wrap);
      return { el: wrap, mount: function(t) { return mountAppElement(t, wrap); }, start: start, pause: pause, reset: reset };
    },

    createHabitGrid: function(containerOrOpts, maybeOpts) {
      var opts = typeof containerOrOpts === 'object' && !(containerOrOpts instanceof Node)
        ? (containerOrOpts || {})
        : Object.assign({ container: containerOrOpts }, maybeOpts || {});
      var habits = Array.isArray(opts.habits) && opts.habits.length ? opts.habits.slice() : ['Deep Work', 'Hydrate 2L', 'Exercise'];
      var days = opts.days || 7;
      var checks = Object.create(null);

      var wrap = document.createElement('div');
      wrap.style.cssText = 'border-radius:16px;padding:16px;border:1px solid #e2e8f0;background:#fff;color:#0f172a;font-family:Inter,system-ui,sans-serif;overflow-x:auto;';

      function render() {
        var html = '<table style="width:100%;border-collapse:collapse;font-size:12.5px;"><thead><tr><th style="text-align:left;padding:8px;">Habit</th>';
        for (var d = 0; d < days; d++) html += '<th style="padding:8px;text-align:center;color:#64748b;">D' + (d + 1) + '</th>';
        html += '<th style="padding:8px;text-align:right;color:#4f46e5;">Streak</th></tr></thead><tbody>';
        habits.forEach(function(h, hi) {
          var count = 0;
          html += '<tr style="border-top:1px solid #f1f5f9;"><td style="padding:9px 8px;font-weight:600;">' + appEsc(h) + '</td>';
          for (var d2 = 0; d2 < days; d2++) {
            var k = hi + ':' + d2;
            var on = Boolean(checks[k]);
            if (on) count++;
            html += '<td style="padding:6px;text-align:center;"><button type="button" data-hk="' + k + '" style="width:26px;height:26px;border-radius:8px;border:1px solid ' + (on ? '#4f46e5' : '#cbd5e1') + ';background:' + (on ? '#4f46e5' : '#f8fafc') + ';color:' + (on ? '#fff' : '#94a3b8') + ';font-weight:700;cursor:pointer;">' + (on ? '✓' : '') + '</button></td>';
          }
          html += '<td style="padding:8px;text-align:right;font-weight:800;color:#4f46e5;">' + count + 'd</td></tr>';
        });
        html += '</tbody></table>';
        wrap.innerHTML = html;
        wrap.querySelectorAll('[data-hk]').forEach(function(btn) {
          btn.onclick = function() {
            var k = btn.getAttribute('data-hk');
            checks[k] = !checks[k];
            if (checks[k] && window.SoundHelper) window.SoundHelper.play('coin', { volume: 0.08 });
            render();
          };
        });
      }

      render();
      mountAppElement(opts.container, wrap);
      return { el: wrap, mount: function(t) { return mountAppElement(t, wrap); }, addHabit: function(name) { habits.push(String(name)); render(); } };
    },

    createMarkdownViewer: function(textOrOpts, maybeOpts) {
      var opts = (textOrOpts && typeof textOrOpts === 'object') ? textOrOpts : (maybeOpts || {});
      var md = (textOrOpts && typeof textOrOpts === 'object') ? String(textOrOpts.text || '') : String(textOrOpts || '');
      var escaped = appEsc(md);
      var html = escaped
        .replace(/^### (.+)$/gm, '<h3 style="font-size:15px;font-weight:700;margin:14px 0 6px;">$1</h3>')
        .replace(/^## (.+)$/gm, '<h2 style="font-size:17px;font-weight:800;margin:16px 0 8px;">$1</h2>')
        .replace(/^# (.+)$/gm, '<h1 style="font-size:20px;font-weight:800;margin:16px 0 10px;">$1</h1>')
        .replace(/^\\s*[-*] (.+)$/gm, '<li style="margin-left:18px;list-style:disc;">$1</li>')
        .replace(/\\*\\*([^*]+)\\*\\*/g, '<strong>$1</strong>')
        .replace(/\\*([^*]+)\\*/g, '<em>$1</em>')
        .replace(/\\n\\n/g, '<br/><br/>')
        .replace(/\\n/g, '<br/>');
      var container = resolveAppContainer(opts.container);
      if (container) container.innerHTML = html;
      return html;
    }
  };

  // -------------------------------------------------------------------------
  // 27) window.CommunityHelper (P2P Realtime Chat + Live Poll & Leaderboard)
  // -------------------------------------------------------------------------
  window.CommunityHelper = {
    createRealtimeChat: function(containerOrOpts, maybeOpts) {
      var opts = typeof containerOrOpts === 'object' && !(containerOrOpts instanceof Node)
        ? (containerOrOpts || {})
        : Object.assign({ container: containerOrOpts }, maybeOpts || {});
      var roomCode = opts.roomCode || '';
      var username = opts.username || ('User-' + Math.floor(100 + Math.random() * 900));
      var messages = [];
      var statusText = roomCode ? ('Room: ' + roomCode) : 'Offline / Ready';

      var wrap = document.createElement('div');
      wrap.style.cssText = 'border-radius:16px;border:1px solid #e2e8f0;background:#ffffff;color:#0f172a;font-family:Inter,system-ui,sans-serif;display:flex;flex-direction:column;height:360px;overflow:hidden;';

      function sendMessage(text) {
        var clean = String(text || '').trim();
        if (!clean) return;
        var msg = { id: 'm_' + Date.now(), sender: username, text: clean, at: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) };
        messages.push(msg);
        if (window.PeerHelper && typeof window.PeerHelper.sync === 'function') {
          try { window.PeerHelper.sync(msg); } catch (e) {}
        }
        renderMessages();
        if (typeof opts.onMessage === 'function') opts.onMessage(msg);
      }

      if (window.PeerHelper && typeof window.PeerHelper.sync === 'function') {
        try {
          window.PeerHelper.sync(null, function(remote) {
            if (remote && remote.text) {
              messages.push(remote);
              renderMessages();
            }
          });
        } catch (e) {}
      }

      var header = document.createElement('div');
      header.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;padding:10px 14px;border-bottom:1px solid #e2e8f0;background:#f8fafc;font-size:12px;';
      var listEl = document.createElement('div');
      listEl.style.cssText = 'flex:1;overflow-y:auto;padding:12px 14px;display:flex;flex-direction:column;gap:8px;';
      var foot = document.createElement('form');
      foot.style.cssText = 'display:flex;gap:8px;padding:10px 14px;border-top:1px solid #e2e8f0;';
      var msgInp = document.createElement('input');
      msgInp.type = 'text';
      msgInp.placeholder = 'Write a message...';
      msgInp.style.cssText = 'flex:1;padding:8px 11px;border-radius:10px;border:1px solid #cbd5e1;font-size:12.5px;';
      var sendBtn = document.createElement('button');
      sendBtn.type = 'submit';
      sendBtn.textContent = 'Send';
      sendBtn.style.cssText = 'padding:8px 14px;border-radius:10px;border:0;background:#4f46e5;color:#fff;font-size:12.5px;font-weight:700;cursor:pointer;';
      foot.appendChild(msgInp);
      foot.appendChild(sendBtn);
      foot.onsubmit = function(e) {
        e.preventDefault();
        if (!msgInp.value.trim()) return;
        sendMessage(msgInp.value);
        msgInp.value = '';
      };

      wrap.appendChild(header);
      wrap.appendChild(listEl);
      wrap.appendChild(foot);

      function renderHeader() {
        header.innerHTML =
          '<span style="font-weight:700;">● ' + appEsc(statusText) + '</span>' +
          '<div style="display:flex;gap:6px;">' +
          '<button type="button" id="__chat_host__" style="padding:4px 9px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;font-size:11px;font-weight:600;cursor:pointer;">Host Room</button>' +
          '<button type="button" id="__chat_join__" style="padding:4px 9px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;font-size:11px;font-weight:600;cursor:pointer;">Join Code</button></div>';
        var hb = header.querySelector('#__chat_host__');
        if (hb) hb.onclick = async function() {
          if (window.PeerHelper) {
            var code = await window.PeerHelper.host();
            roomCode = code;
            statusText = 'Live Room: ' + code;
            renderHeader();
          }
        };
        var jb = header.querySelector('#__chat_join__');
        if (jb) jb.onclick = function() {
          if (window.UIHelper) {
            var inp = document.createElement('input');
            inp.placeholder = '4-letter room code';
            inp.style.cssText = 'width:100%;padding:9px;border-radius:9px;border:1px solid rgba(255,255,255,0.2);background:rgba(255,255,255,0.08);color:#fff;';
            window.UIHelper.modal({
              title: 'Join Chat Room',
              content: inp,
              confirmText: 'Join',
              onConfirm: async function() {
                if (window.PeerHelper && inp.value.trim()) {
                  await window.PeerHelper.join(inp.value.trim().toUpperCase());
                  roomCode = inp.value.trim().toUpperCase();
                  statusText = 'Connected: ' + roomCode;
                  renderHeader();
                }
              }
            });
          }
        };
      }

      function renderMessages() {
        listEl.innerHTML = messages.length
          ? messages.map(function(m) {
              var mine = m.sender === username;
              return '<div style="align-self:' + (mine ? 'flex-end' : 'flex-start') + ';max-width:80%;padding:8px 12px;border-radius:12px;background:' + (mine ? '#4f46e5' : '#f1f5f9') + ';color:' + (mine ? '#fff' : '#0f172a') + ';font-size:12.5px;">' +
                '<div style="font-size:10px;opacity:0.75;margin-bottom:2px;">' + appEsc(m.sender) + ' • ' + appEsc(m.at || '') + '</div>' +
                '<div>' + appEsc(m.text) + '</div></div>';
            }).join('')
          : '<div style="text-align:center;color:#94a3b8;margin:auto;">No messages yet. Host a room or say hello!</div>';
        listEl.scrollTop = listEl.scrollHeight;
      }

      renderHeader();
      renderMessages();
      mountAppElement(opts.container, wrap);
      return {
        el: wrap,
        mount: function(t) { return mountAppElement(t, wrap); },
        sendMessage: sendMessage,
        getMessages: function() { return messages.slice(); }
      };
    },

    createPollAndLeaderboard: function(containerOrOpts, maybeOpts) {
      var opts = typeof containerOrOpts === 'object' && !(containerOrOpts instanceof Node)
        ? (containerOrOpts || {})
        : Object.assign({ container: containerOrOpts }, maybeOpts || {});
      var pollOpts = (Array.isArray(opts.options) && opts.options.length ? opts.options : ['Option A', 'Option B']).map(function(o) {
        return typeof o === 'string' ? { label: o, votes: 0 } : { label: o.label || 'Option', votes: Number(o.votes || 0) };
      });
      var entries = Array.isArray(opts.entries) ? opts.entries.slice() : [];
      var votedIdx = -1;

      var wrap = document.createElement('div');
      wrap.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px;width:100%;font-family:Inter,system-ui,sans-serif;';

      function render() {
        wrap.innerHTML = '';
        var totalVotes = pollOpts.reduce(function(acc, o) { return acc + o.votes; }, 0);
        var pollCard = document.createElement('div');
        pollCard.style.cssText = 'border-radius:16px;padding:16px;border:1px solid #e2e8f0;background:#fff;color:#0f172a;';
        pollCard.innerHTML = '<div style="font-size:14px;font-weight:800;margin-bottom:10px;">' + appEsc(opts.question || 'Live Community Poll') + '</div>';
        pollOpts.forEach(function(opt, idx) {
          var pct = totalVotes ? Math.round((opt.votes / totalVotes) * 100) : 0;
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.style.cssText = 'position:relative;display:block;width:100%;text-align:left;margin-bottom:8px;padding:9px 12px;border-radius:10px;border:1px solid ' + (votedIdx === idx ? '#4f46e5' : '#e2e8f0') + ';background:#f8fafc;overflow:hidden;cursor:pointer;';
          btn.innerHTML =
            '<span style="position:absolute;left:0;top:0;bottom:0;width:' + pct + '%;background:rgba(79,70,229,0.14);transition:width 240ms ease;"></span>' +
            '<span style="position:relative;display:flex;justify-content:space-between;font-size:12.5px;font-weight:600;"><span>' + appEsc(opt.label) + '</span><span>' + pct + '% (' + opt.votes + ')</span></span>';
          btn.onclick = function() {
            opt.votes++;
            votedIdx = idx;
            if (window.SoundHelper) window.SoundHelper.play('coin', { volume: 0.08 });
            render();
          };
          pollCard.appendChild(btn);
        });
        wrap.appendChild(pollCard);

        if (entries.length || opts.showLeaderboard !== false) {
          var lbCard = document.createElement('div');
          lbCard.style.cssText = 'border-radius:16px;padding:16px;border:1px solid #e2e8f0;background:#fff;color:#0f172a;';
          lbCard.innerHTML = '<div style="font-size:14px;font-weight:800;margin-bottom:10px;">Leaderboard</div>';
          var sorted = entries.slice().sort(function(a, b) { return Number(b.score || 0) - Number(a.score || 0); });
          if (!sorted.length) {
            lbCard.innerHTML += '<div style="font-size:12px;color:#94a3b8;">No scores recorded yet.</div>';
          } else {
            sorted.forEach(function(ent, idx) {
              var badge = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : ('#' + (idx + 1));
              var row = document.createElement('div');
              row.style.cssText = 'display:flex;align-items:center;justify-content:space-between;padding:7px 0;border-bottom:1px solid #f1f5f9;font-size:12.5px;';
              row.innerHTML = '<span style="font-weight:600;">' + badge + ' ' + appEsc(ent.name || 'Member') + '</span><span style="font-weight:800;color:#4f46e5;">' + appEsc(ent.score || 0) + '</span>';
              lbCard.appendChild(row);
            });
          }
          wrap.appendChild(lbCard);
        }
      }

      render();
      mountAppElement(opts.container, wrap);
      return {
        el: wrap,
        mount: function(t) { return mountAppElement(t, wrap); },
        vote: function(idx) { if (pollOpts[idx]) { pollOpts[idx].votes++; render(); } },
        addEntry: function(name, score) { entries.push({ name: name, score: score }); render(); }
      };
    }
  };
`;
