(() => {
  const lanes = document.querySelector('[data-forwarding-lanes]')
  const sweep = document.querySelector('[data-forwarding-sweep]')
  const language = document.documentElement.lang
  const format = new Intl.NumberFormat(language)
  const laneOffset = lanes.querySelector('input')
  const offset = sweep.querySelector('input')
  const length = sweep.querySelector('select')
  // Keep the selected experiment when the reader switches language in this tab.
  for (const field of [laneOffset, offset, length]) {
    const key = 'rattle-forwarding:' + field.id
    try {
      const saved = sessionStorage.getItem(key)
      if (saved && (field !== length || Array.from(length.options).some(o => o.value === saved))) field.value = saved
    } catch {}
    field.addEventListener('input', () => {
      try { sessionStorage.setItem(key, field.value) } catch {}
    })
  }
  function showLoad() {
    const d = laneOffset.valueAsNumber
    lanes.querySelector('[data-distance]').textContent = d
    lanes.querySelector('[data-split]').textContent = (d - 32) + ' + ' + (64 - d) + (language === 'ru' ? ' Б' : ' B')
    // The source covers half of the 64-byte history. The split stays at P-32.
    lanes.style.setProperty('--start', (64 - d) / 64 * 100 + '%')
    lanes.style.setProperty('--first', (d - 32) / 32 * 100 + '%')
  }
  laneOffset.addEventListener('input', showLoad)
  showLoad()

  const rates = JSON.parse(sweep.dataset.series)
  const marker = sweep.querySelector('line')
  function showRates() {
    const i = offset.valueAsNumber - 1
    const [base, final] = rates[length.value][i]
    marker.setAttribute('x1', i)
    marker.setAttribute('x2', i)
    sweep.querySelector('[data-distance]').textContent = i + 1
    sweep.querySelector('[data-base]').textContent = format.format(base)
    sweep.querySelector('[data-final]').textContent = format.format(final)
  }
  function drawSweep() {
    const pairs = rates[length.value]
    const scale = Math.ceil(Math.max(...pairs.flat()) / 20000) * 20000
    sweep.querySelectorAll('.forward-axis span').forEach((tick, i) => {
      tick.textContent = scale * (4 - i) / 4
    })
    sweep.querySelectorAll('polyline').forEach((line, j) => {
      const points = pairs.map((pair, i) => i + ',' + (100000 - pair[j] * 100000 / scale))
      line.setAttribute('points', points.join(' '))
    })
    showRates()
  }
  offset.addEventListener('input', showRates)
  length.addEventListener('change', drawSweep)
  drawSweep()
  sweep.querySelector('[data-static-length]').hidden = true
  for (const control of document.querySelectorAll('.forward-controls')) control.hidden = false
})()
