/**
 * Chart.js Wrappers untuk EduPortal (Tanpa destroy() flicker — update in-place)
 */
window.EduCharts = (function () {
  const _instances = {};

  function safeDestroy(id) {
    if (_instances[id] && !document.getElementById(id)) {
      _instances[id].destroy();
      delete _instances[id];
    }
  }

  function renderLine(canvasId, labels, datasets) {
    if (typeof Chart === 'undefined') return;
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    if (_instances[canvasId] && _instances[canvasId].canvas === canvas) {
      _instances[canvasId].data.labels = labels;
      _instances[canvasId].data.datasets = datasets;
      _instances[canvasId].update('none');
      return;
    }
    if (_instances[canvasId]) _instances[canvasId].destroy();

    const grad = ctx.createLinearGradient(0, 0, 0, 220);
    grad.addColorStop(0, 'rgba(21, 94, 239, 0.22)');
    grad.addColorStop(1, 'rgba(21, 94, 239, 0.0)');

    const styled = datasets.map(function (ds, i) {
      const color = ds.borderColor || (i === 0 ? '#155EEF' : '#16A34A');
      return Object.assign({
        tension: 0.4,
        borderWidth: 2.5,
        pointRadius: 4,
        pointHoverRadius: 6,
        pointBackgroundColor: '#FFFFFF',
        pointBorderColor: color,
        pointBorderWidth: 2,
        fill: i === 0,
        backgroundColor: i === 0 ? grad : 'transparent'
      }, ds, { borderColor: color });
    });

    _instances[canvasId] = new Chart(ctx, {
      type: 'line',
      data: { labels: labels, datasets: styled },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { display: datasets.length > 1, position: 'top', align: 'end', labels: { usePointStyle: true, boxWidth: 8, font: { size: 11 } } },
          tooltip: {
            backgroundColor: '#0F172A',
            padding: 10,
            cornerRadius: 10,
            titleFont: { size: 12, weight: 'bold' },
            bodyFont: { size: 12 }
          }
        },
        scales: {
          x: { grid: { display: false }, ticks: { color: '#64748B', font: { size: 11 } } },
          y: { beginAtZero: true, grid: { color: '#EEF2F7' }, ticks: { color: '#64748B', font: { size: 11 } } }
        }
      }
    });
  }

  function renderDonut(canvasId, labels, values, colors) {
    if (typeof Chart === 'undefined') return;
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const palette = colors || ['#155EEF', '#16A34A', '#EA580C', '#7C3AED', '#0EA5E9', '#EC4899'];

    if (_instances[canvasId] && _instances[canvasId].canvas === canvas) {
      _instances[canvasId].data.labels = labels;
      _instances[canvasId].data.datasets[0].data = values;
      _instances[canvasId].update('none');
      return;
    }
    if (_instances[canvasId]) _instances[canvasId].destroy();

    _instances[canvasId] = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: labels.length ? labels : ['Belum ada data'],
        datasets: [{
          data: values.length ? values : [1],
          backgroundColor: values.length ? palette.slice(0, values.length) : ['#E5ECF6'],
          borderWidth: 2,
          borderColor: '#FFFFFF',
          hoverOffset: 6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '66%',
        plugins: {
          legend: { position: 'right', labels: { usePointStyle: true, boxWidth: 10, padding: 12, color: '#334155', font: { size: 11.5 } } },
          tooltip: { backgroundColor: '#0F172A', cornerRadius: 10, padding: 10 }
        }
      }
    });
  }

  function cleanup() {
    Object.keys(_instances).forEach(safeDestroy);
  }

  return { renderLine: renderLine, renderDonut: renderDonut, cleanup: cleanup };
})();
