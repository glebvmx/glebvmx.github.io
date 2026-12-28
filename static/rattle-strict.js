// A block family with distance one. Changing S keeps S + M = 8.
(() => {
  const key = 'rattle-strict-lz4:example'
  for (const fig of document.querySelectorAll('.rs-demo')) {
    const find = key => fig.querySelector('[data-rs-' + key + ']')
    const ru = fig.lang === 'ru'
    const picks = fig.querySelectorAll('button[data-pair]')
    const start = find('start'), tail = find('tail')
    function draw(s, l) {
      const m = 8 - s
      const end = 'BCDEFGH'.slice(0, l)
      const output = 'AAAAAAAA' + end
      const bytes = [s * 16 + m - 4, ...Array(s).fill(65), 1, 0, l * 16,
        ...Array.from(end, c => c.charCodeAt(0))]
      start.value = s
      tail.value = l
      find('s').textContent = s
      find('l').textContent = l
      for (const button of picks) {
        button.setAttribute('aria-pressed', String(button.dataset.pair === s + ',' + l))
      }
      find('bytes').replaceChildren(...Array.from(output, (c, i) => {
        const cell = document.createElement('span')
        cell.textContent = c
        if (i >= s && i < 8) cell.className = 'rs-copy'
        return cell
      }))
      find('hex').textContent = bytes.map(b => b.toString(16).padStart(2, '0')).join(' ')
      const enough = l >= 5 && m + l >= 12
      find('math').textContent = 'L = ' + l + (l >= 5 ? ' ≥ ' : ' < ') + '5 · M + L = ' +
        m + ' + ' + l + ' = ' + (m + l) + (m + l >= 12 ? ' ≥ ' : ' < ') + '12'
      find('result').textContent = enough
        ? (ru ? 'Strict принимает блок' : 'Strict accepts the block')
        : (ru ? 'Strict отклоняет блок' : 'Strict rejects the block')
      fig.dataset.accepted = String(enough)
    }
    function update(s, l) {
      draw(s, l)
      try { sessionStorage.setItem(key, s + ',' + l) } catch {}
    }
    for (const button of picks) {
      button.addEventListener('click', () => update(...button.dataset.pair.split(',').map(Number)))
    }
    for (const input of [start, tail]) {
      input.addEventListener('input', () => update(Number(start.value), Number(tail.value)))
    }
    // The site's language link navigates to a separate page in the same tab.
    let pair = '1,5'
    try {
      const saved = sessionStorage.getItem(key)
      if (/^[1-4],[0-7]$/.test(saved)) pair = saved
    } catch {}
    draw(...pair.split(',').map(Number))
    find('static').hidden = true
    find('live').hidden = false
  }
})()
