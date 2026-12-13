// Leaflet Map Dark Theme Configuration
export const mapTheme = {
  // Dark theme tile layer
  darkTileLayer: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
  
  // Dark theme tile layer attribution
  darkTileAttribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
  
  // Alternative dark tile layers
  alternativeTiles: {
    darkMatter: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    darkMatterNoLabels: 'https://{s}.basemaps.cartocdn.com/dark_nolabels/{z}/{x}/{y}{r}.png',
    positron: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
    positronNoLabels: 'https://{s}.basemaps.cartocdn.com/light_nolabels/{z}/{x}/{y}{r}.png'
  },
  
  // Map style options
  mapStyle: {
    // Default map options
    center: [20.5937, 78.9629], // India center
    zoom: 5,
    zoomControl: true,
    scrollWheelZoom: true,
    dragging: true,
    touchZoom: true,
    doubleClickZoom: true,
    boxZoom: true,
    keyboard: true,
    tap: true,
    
    // Dark theme specific options
    attributionControl: true,
    fadeAnimation: true,
    zoomAnimation: true,
    markerZoomAnimation: true,
    trackResize: true,
    
    // Custom CSS for dark theme
    className: 'dark-map'
  },
  
  // Marker styles
  markers: {
    fraud: {
      icon: L.divIcon({
        className: 'fraud-marker',
        html: '<div style="background-color: #CF6679; width: 20px; height: 20px; border-radius: 50%; border: 3px solid #FFFFFF; box-shadow: 0 0 10px rgba(207, 102, 121, 0.8);"></div>',
        iconSize: [20, 20],
        iconAnchor: [10, 10]
      })
    },
    safe: {
      icon: L.divIcon({
        className: 'safe-marker',
        html: '<div style="background-color: #4CAF50; width: 20px; height: 20px; border-radius: 50%; border: 3px solid #FFFFFF; box-shadow: 0 0 10px rgba(76, 175, 80, 0.8);"></div>',
        iconSize: [20, 20],
        iconAnchor: [10, 10]
      })
    },
    warning: {
      icon: L.divIcon({
        className: 'warning-marker',
        html: '<div style="background-color: #FFA000; width: 20px; height: 20px; border-radius: 50%; border: 3px solid #FFFFFF; box-shadow: 0 0 10px rgba(255, 160, 0, 0.8);"></div>',
        iconSize: [20, 20],
        iconAnchor: [10, 10]
      })
    }
  },
  
  // Popup styles
  popup: {
    className: 'dark-popup',
    maxWidth: 300,
    minWidth: 200,
    maxHeight: 400,
    autoPan: true,
    autoPanPadding: [50, 50],
    closeButton: true,
    closeOnEscapeKey: true,
    closeOnClick: false,
    autoClose: false,
    keepInView: true
  },
  
  // Cluster marker styles
  cluster: {
    iconCreateFunction: function(cluster) {
      const count = cluster.getChildCount();
      let size, className;
      
      if (count < 10) {
        size = 'small';
        className = 'cluster-small';
      } else if (count < 100) {
        size = 'medium';
        className = 'cluster-medium';
      } else {
        size = 'large';
        className = 'cluster-large';
      }
      
      return L.divIcon({
        html: `<div class="${className}"><span>${count}</span></div>`,
        className: 'marker-cluster',
        iconSize: L.point(40, 40)
      });
    },
    styles: {
      small: {
        backgroundColor: 'rgba(187, 134, 252, 0.8)',
        border: '2px solid #BB86FC',
        color: '#FFFFFF',
        borderRadius: '50%',
        fontSize: '12px',
        fontWeight: 'bold'
      },
      medium: {
        backgroundColor: 'rgba(3, 218, 198, 0.8)',
        border: '2px solid #03DAC6',
        color: '#FFFFFF',
        borderRadius: '50%',
        fontSize: '14px',
        fontWeight: 'bold'
      },
      large: {
        backgroundColor: 'rgba(255, 160, 0, 0.8)',
        border: '2px solid #FFA000',
        color: '#FFFFFF',
        borderRadius: '50%',
        fontSize: '16px',
        fontWeight: 'bold'
      }
    }
  }
};

// Function to create a dark themed map
export const createDarkMap = (containerId, options = {}) => {
  const mapOptions = {
    ...mapTheme.mapStyle,
    ...options
  };
  
  const map = L.map(containerId, mapOptions);
  
  // Add dark tile layer
  L.tileLayer(mapTheme.darkTileLayer, {
    attribution: mapTheme.darkTileAttribution,
    maxZoom: 19,
    subdomains: 'abcd'
  }).addTo(map);
  
  return map;
};

// Function to add custom CSS for map dark theme
export const addMapDarkThemeCSS = () => {
  const style = document.createElement('style');
  style.textContent = `
    .dark-map {
      background-color: #121212 !important;
    }
    
    .dark-popup .leaflet-popup-content-wrapper {
      background-color: #1E1E1E !important;
      color: #FFFFFF !important;
      border: 1px solid #2C2C2C !important;
      border-radius: 8px !important;
      box-shadow: 0 8px 32px rgba(0, 0, 0, 0.4) !important;
    }
    
    .dark-popup .leaflet-popup-tip {
      background-color: #1E1E1E !important;
    }
    
    .dark-popup .leaflet-popup-close-button {
      color: #BB86FC !important;
      font-size: 18px !important;
      font-weight: bold !important;
    }
    
    .dark-popup .leaflet-popup-close-button:hover {
      color: #03DAC6 !important;
    }
    
    .marker-cluster {
      display: flex !important;
      align-items: center !important;
      justify-content: center !important;
      font-family: 'Segoe UI', system-ui, sans-serif !important;
      box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3) !important;
    }
    
    .cluster-small {
      width: 40px !important;
      height: 40px !important;
      background-color: rgba(187, 134, 252, 0.8) !important;
      border: 2px solid #BB86FC !important;
      color: #FFFFFF !important;
      border-radius: 50% !important;
      font-size: 12px !important;
      font-weight: bold !important;
    }
    
    .cluster-medium {
      width: 50px !important;
      height: 50px !important;
      background-color: rgba(3, 218, 198, 0.8) !important;
      border: 2px solid #03DAC6 !important;
      color: #FFFFFF !important;
      border-radius: 50% !important;
      font-size: 14px !important;
      font-weight: bold !important;
    }
    
    .cluster-large {
      width: 60px !important;
      height: 60px !important;
      background-color: rgba(255, 160, 0, 0.8) !important;
      border: 2px solid #FFA000 !important;
      color: #FFFFFF !important;
      border-radius: 50% !important;
      font-size: 16px !important;
      font-weight: bold !important;
    }
    
    .fraud-marker {
      background: transparent !important;
      border: none !important;
    }
    
    .safe-marker {
      background: transparent !important;
      border: none !important;
    }
    
    .warning-marker {
      background: transparent !important;
      border: none !important;
    }
  `;
  
  document.head.appendChild(style);
};

// Export default theme
export default mapTheme;
