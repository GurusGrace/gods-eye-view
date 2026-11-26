// Info page logic (kept external: the app CSP blocks inline scripts).
    (() => {
      const fmt = (n) => Number(n).toLocaleString('en-GB');
      const rowsEl = document.getElementById('rows');
      const toast = (msg) => { const t = document.getElementById('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 2600); };
      let data = null, sortKey = 'count', query = '';
      const chan = ('BroadcastChannel' in window) ? new BroadcastChannel('gev-globe') : null;
      let acked = false;
      if (chan) chan.onmessage = (e) => { if (e.data && e.data.type === 'flyTo:ack') acked = true; };
      function fly(c) {
        const msg = { type: 'flyTo', lon: c.lon, lat: c.lat, label: c.country, iso3: c.iso3 };
        acked = false;
        if (chan) chan.postMessage(msg);
        setTimeout(() => {
          if (acked) { toast('Flying the globe to ' + c.country + ' \u2014 switch to the globe tab'); return; }
          window.open('/#flyto=' + c.lon + ',' + c.lat, '_blank');
        }, 1500);
      }
      function render() {
        if (!data) return;
        const max = Math.max(...data.countries.map((c) => c.count), 1);
        let list = data.countries.slice();
        const ranks = new Map(list.map((c, i) => [c.iso3, i + 1]));
        if (sortKey === 'country') list.sort((a, b) => a.country.localeCompare(b.country));
        if (query) list = list.filter((c) => (c.country + ' ' + c.iso3).toLowerCase().includes(query));
        rowsEl.textContent = '';
        for (const c of list) {
          const tr = document.createElement('tr');
          tr.tabIndex = 0;
          tr.title = 'Fly the globe to ' + c.country;
          const w = Math.max(0.6, (c.count / max) * 100).toFixed(1);
          tr.innerHTML = '<td class="r">' + ranks.get(c.iso3) + '</td><td></td><td class="iso">' + c.iso3 + '</td>' +
            '<td class="bar"><div class="barfill" style="width:' + w + '%"></div></td><td class="n">' + fmt(c.count) + '</td>' +
            '<td class="src"><a target="_blank" rel="noopener" title="Open this OpenStreetMap query in overpass turbo">OSM&nbsp;&#8599;</a></td>';
          const q = '[out:json][timeout:60];area["ISO3166-1"="' + c.iso2 + '"][admin_level=2]->.a;nwr["amenity"="place_of_worship"]["religion"="sikh"](area.a);out center;';
          tr.children[1].textContent = c.country;
          const src = tr.querySelector('.src a'); src.href = 'https://overpass-turbo.eu/?Q=' + encodeURIComponent(q) + '&R'; src.addEventListener('click', (e) => e.stopPropagation());
          tr.addEventListener('click', () => fly(c));
          tr.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fly(c); } });
          rowsEl.appendChild(tr);
        }
        if (!list.length) rowsEl.innerHTML = '<tr><td colspan="6" class="note">No matching country.</td></tr>';
      }
      document.getElementById('filter').addEventListener('input', (e) => { query = e.target.value.trim().toLowerCase(); render(); });
      for (const b of document.querySelectorAll('[data-sort]')) b.addEventListener('click', () => {
        sortKey = b.dataset.sort; document.querySelectorAll('[data-sort]').forEach((x) => x.classList.toggle('on', x === b)); render();
      });
      fetch('/data/gurudwaras_by_country.json', { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then((j) => {
        data = j;
        document.getElementById('total').textContent = fmt(j.total);
        document.getElementById('total-lbl').textContent = 'gurdwaras mapped in OpenStreetMap, in ' + j.countries.length + ' countries \u2014 as of ' +
          new Date(j.retrieved + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
        render();
      }).catch(() => { rowsEl.innerHTML = '<tr><td colspan="6" class="note">Could not load the country counts.</td></tr>'; });
    })();
