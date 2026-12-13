// Chart.js Dark Theme Configuration
export const chartTheme = {
  // Common chart options for dark theme
  common: {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        labels: {
          color: '#FFFFFF',
          font: {
            size: 14,
            weight: '500'
          },
          padding: 20,
          usePointStyle: true,
          pointStyle: 'circle'
        },
        position: 'top',
        align: 'center'
      },
      tooltip: {
        backgroundColor: '#1E1E1E',
        titleColor: '#BB86FC',
        bodyColor: '#FFFFFF',
        borderColor: '#2C2C2C',
        borderWidth: 1,
        cornerRadius: 8,
        displayColors: true,
        titleFont: {
          size: 14,
          weight: '600'
        },
        bodyFont: {
          size: 12
        },
        padding: 12,
        bodySpacing: 8
      }
    },
    scales: {
      x: {
        grid: {
          color: '#2C2C2C',
          borderColor: '#2C2C2C',
          lineWidth: 1
        },
        ticks: {
          color: '#B3B3B3',
          font: {
            size: 12
          },
          padding: 8
        }
      },
      y: {
        grid: {
          color: '#2C2C2C',
          borderColor: '#2C2C2C',
          lineWidth: 1
        },
        ticks: {
          color: '#B3B3B3',
          font: {
            size: 12
          },
          padding: 8
        }
      }
    },
    layout: {
      padding: {
        top: 20,
        right: 20,
        bottom: 20,
        left: 20
      }
    }
  },

  // Bar chart specific options
  bar: {
    backgroundColor: 'rgba(187, 134, 252, 0.8)',
    borderColor: '#BB86FC',
    borderWidth: 2,
    borderRadius: 4,
    borderSkipped: false,
    hoverBackgroundColor: '#03DAC6',
    hoverBorderColor: '#03DAC6'
  },

  // Line chart specific options
  line: {
    borderColor: '#BB86FC',
    backgroundColor: 'rgba(187, 134, 252, 0.1)',
    borderWidth: 3,
    pointBackgroundColor: '#BB86FC',
    pointBorderColor: '#FFFFFF',
    pointBorderWidth: 2,
    pointRadius: 6,
    pointHoverRadius: 8,
    pointHoverBackgroundColor: '#03DAC6',
    pointHoverBorderColor: '#FFFFFF',
    fill: true,
    tension: 0.4
  },

  // Doughnut/Pie chart specific options
  doughnut: {
    backgroundColor: [
      '#BB86FC',
      '#03DAC6',
      '#4CAF50',
      '#FFA000',
      '#CF6679',
      '#9C27B0',
      '#FF5722',
      '#2196F3'
    ],
    borderColor: '#2C2C2C',
    borderWidth: 2
  },

  // Radar chart specific options
  radar: {
    borderColor: '#BB86FC',
    backgroundColor: 'rgba(187, 134, 252, 0.1)',
    borderWidth: 2,
    pointBackgroundColor: '#BB86FC',
    pointBorderColor: '#FFFFFF',
    pointBorderWidth: 2,
    pointRadius: 4,
    pointHoverRadius: 6
  },

  // Polar area chart specific options
  polarArea: {
    backgroundColor: [
      'rgba(187, 134, 252, 0.8)',
      'rgba(3, 218, 198, 0.8)',
      'rgba(76, 175, 80, 0.8)',
      'rgba(255, 160, 0, 0.8)',
      'rgba(207, 102, 121, 0.8)'
    ],
    borderColor: '#2C2C2C',
    borderWidth: 1
  }
};

// Function to apply dark theme to any chart
export const applyDarkTheme = (chartInstance) => {
  if (chartInstance && chartInstance.data) {
    // Update chart colors based on type
    const chartType = chartInstance.config.type;
    
    if (chartType === 'bar') {
      chartInstance.data.datasets.forEach(dataset => {
        dataset.backgroundColor = chartTheme.bar.backgroundColor;
        dataset.borderColor = chartTheme.bar.borderColor;
        dataset.hoverBackgroundColor = chartTheme.bar.hoverBackgroundColor;
      });
    } else if (chartType === 'line') {
      chartInstance.data.datasets.forEach(dataset => {
        dataset.borderColor = chartTheme.line.borderColor;
        dataset.backgroundColor = chartTheme.line.backgroundColor;
        dataset.pointBackgroundColor = chartTheme.line.pointBackgroundColor;
      });
    } else if (chartType === 'doughnut' || chartType === 'pie') {
      chartInstance.data.datasets.forEach(dataset => {
        dataset.backgroundColor = chartTheme.doughnut.backgroundColor;
        dataset.borderColor = chartTheme.doughnut.borderColor;
      });
    }
    
    chartInstance.update('none');
  }
};

// Function to get chart options with dark theme
export const getChartOptions = (chartType = 'bar', customOptions = {}) => {
  const baseOptions = chartTheme.common;
  
  // Merge with chart-specific options
  const chartSpecificOptions = chartTheme[chartType] || {};
  
  // Merge with custom options
  return {
    ...baseOptions,
    ...chartSpecificOptions,
    ...customOptions
  };
};

// Export default theme
export default chartTheme;
