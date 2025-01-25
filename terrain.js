import { viewer } from './3dView.js';

const canvas = document.getElementById('terrainCanvas');
const ctx = canvas.getContext('2d');
const regenerateBtn = document.getElementById('regenerateBtn');
const copyBtn = document.getElementById('copyBtn');
const uploadBtn = document.getElementById('uploadBtn');
const imageInput = document.getElementById('imageInput');

// Set canvas size
canvas.width = 800;
canvas.height = 600;

class TerrainGenerator {
  constructor() {
    this.scale = 500;
    this.octaves = 6;
    this.persistence = 0.5;
    this.elevation = 1.2;
    this.mountainScale = 250;
    this.deformationScale = 800;
    this.deformStrength = 30;
    this.iterationsCount = 3;
    this.heightMap = new Float32Array(canvas.width * canvas.height);
    this.colorPalette = [
      { height: 0.05, color: '#001a33' },  // Abyssal depths
      { height: 0.08, color: '#002952' },  // Deep ocean trenches
      { height: 0.12, color: '#003366' },  // Deep ocean
      { height: 0.15, color: '#00395c' },  // Mid-deep ocean transitional
      { height: 0.18, color: '#004872' },  // Mid-deep ocean
      { height: 0.21, color: '#005c8f' },  // Upper deep ocean
      { height: 0.24, color: '#0066a3' },  // Lower shallow ocean
      { height: 0.26, color: '#0077b3' },  // Shallow ocean
      { height: 0.28, color: '#0088cc' },  // Upper shallow ocean
      { height: 0.3, color: '#0099cc' },   // Very shallow water
      { height: 0.31, color: '#b3ae8f' },  // Wet sand
      { height: 0.32, color: '#bfba9c' },  // Damp sand
      { height: 0.33, color: '#ccc6a8' },  // Tidal sand
      { height: 0.34, color: '#d9d2b4' },  // Light wet sand
      { height: 0.35, color: '#e6dfc1' },  // Dry sand
      { height: 0.36, color: '#f2ebcd' },  // Upper beach sand
      { height: 0.37, color: '#fff7da' },  // Dune sand
      { height: 0.38, color: '#fff2cc' },  // Wind-blown sand
      { height: 0.4, color: '#2d8624' },   // Coastal grass
      { height: 0.45, color: '#339933' },  // Lower grass plains
      { height: 0.5, color: '#338833' },   // Mid grass plains
      { height: 0.55, color: '#267326' },  // Upper grass plains
      { height: 0.6, color: '#1a6600' },   // Highland grass
      { height: 0.65, color: '#0f5200' },  // Forest transition
      { height: 0.7, color: '#666666' },   // Mountain base
      { height: 0.75, color: '#787878' },  // Lower mountain
      { height: 0.8, color: '#8a8a8a' },   // Mid mountain
      { height: 0.83, color: '#9c9c9c' },  // Upper mountain
      { height: 0.85, color: '#b0b0b0' },  // Snow transition
      { height: 0.87, color: '#c8c8c8' },  // First snow layer
      { height: 0.89, color: '#d6d6d6' },  // Light snow
      { height: 0.91, color: '#e0e0e0' },  // Mid snow
      { height: 0.93, color: '#e8e8e8' },  // Deep snow
      { height: 0.95, color: '#f0f0f0' },  // Packed snow
      { height: 0.97, color: '#f5f5f5' },  // Crystal snow
      { height: 0.98, color: '#f8f8f8' },  // Pure snow
      { height: 0.99, color: '#fafafa' },  // Pristine snow
      { height: 1.0, color: '#ffffff' }    // Peak snow
    ];
    this.riverCount = 15;
    this.riverMinLength = 50;
    this.minHeightForRiverStart = 0.65;
    this.rivers = [];
  }

  generateDeformationNoise(x, y) {
    const deformX = window.simplex.noise2D(x / this.deformationScale, y / this.deformationScale) * this.deformStrength;
    const deformY = window.simplex.noise2D((x + 1000) / this.deformationScale, (y + 1000) / this.deformationScale) * this.deformStrength;
    return { x: deformX, y: deformY };
  }

  generateNoise(x, y) {
    const deform = this.generateDeformationNoise(x, y);
    const deformedX = x + deform.x;
    const deformedY = y + deform.y;

    let amplitude = 1;
    let frequency = 1;
    let noiseHeight = 0;
    let amplitudeSum = 0;

    // Base terrain noise
    for(let i = 0; i < this.octaves; i++) {
      const sampleX = deformedX * frequency / this.scale;
      const sampleY = deformedY * frequency / this.scale;
      
      const noiseValue = (window.simplex.noise2D(sampleX, sampleY) + 1) / 2;
      noiseHeight += noiseValue * amplitude;
      
      amplitudeSum += amplitude;
      amplitude *= this.persistence;
      frequency *= 2;
    }

    // Enhanced mountain generation with multiple layers and peaks
    let mountainNoise = 0;
    amplitude = 1;
    frequency = 1;
    
    // Primary mountain ranges
    for(let i = 0; i < 3; i++) {
      const sampleX = deformedX * frequency / this.mountainScale;
      const sampleY = deformedY * frequency / this.mountainScale;
      
      // Use ridged noise for sharper peaks
      const noiseValue = 1 - Math.abs(window.simplex.noise2D(sampleX + 1000, sampleY + 1000));
      mountainNoise += Math.pow(noiseValue, 2) * amplitude;
      
      amplitude *= 0.4;
      frequency *= 2.5;
    }

    // Sharp peaks generation
    let peakNoise = 0;
    amplitude = 0.7;
    frequency = 4;
    
    for(let i = 0; i < 3; i++) {
      const sampleX = deformedX * frequency / (this.mountainScale * 0.3);
      const sampleY = deformedY * frequency / (this.mountainScale * 0.3);
      
      // Create very sharp ridges for peaks
      const baseNoise = window.simplex.noise2D(sampleX + 3000, sampleY + 3000);
      const ridgedNoise = 1 - Math.abs(baseNoise);
      const sharpPeak = Math.pow(ridgedNoise, 3);
      
      peakNoise += sharpPeak * amplitude;
      
      amplitude *= 0.5;
      frequency *= 2;
    }

    // Secondary mountain features (smaller peaks and variations)
    let secondaryMountainNoise = 0;
    amplitude = 0.5;
    frequency = 3;
    for(let i = 0; i < 4; i++) {
      const sampleX = deformedX * frequency / (this.mountainScale * 0.4);
      const sampleY = deformedY * frequency / (this.mountainScale * 0.4);
      
      const noiseValue = Math.abs(window.simplex.noise2D(sampleX + 2000, sampleY + 2000));
      secondaryMountainNoise += noiseValue * amplitude;
      
      amplitude *= 0.5;
      frequency *= 2;
    }

    // Ridge generation with varying heights
    const ridgeNoise = Math.abs(window.simplex.noise2D(deformedX / 300, deformedY / 300));
    const ridgeDetail = Math.abs(window.simplex.noise2D(deformedX / 100, deformedY / 100));
    const warpedRidge = Math.pow(ridgeNoise * (1 + ridgeDetail * 0.5), 2) * 0.6;

    // Peak clustering for mountain ranges
    const peakCluster = Math.pow(Math.abs(window.simplex.noise2D(deformedX / 400, deformedY / 400)), 3);
    const peakIntensity = Math.pow(Math.abs(window.simplex.noise2D(deformedX / 200, deformedY / 200)), 2);
    
    // Terrain detail noise for varying mountain faces
    const detailNoise = (window.simplex.noise2D(deformedX / 50, deformedY / 50) + 1) / 2;

    // Water detail
    const waterDetail = (window.simplex.noise2D(deformedX / 200, deformedY / 200) + 1) / 2;

    // Enhanced water detailing
    const waterLayers = {
      deepCurrents: (window.simplex.noise2D(deformedX / 400, deformedY / 400) + 1) / 2,
      surfaceWaves: (window.simplex.noise2D(deformedX / 100, deformedY / 100) + 1) / 2,
      ripples: (window.simplex.noise2D(deformedX / 50, deformedY / 50) + 1) / 2,
      microWaves: (window.simplex.noise2D(deformedX / 25, deformedY / 25) + 1) / 2,
      underwaterTerrain: (window.simplex.noise2D(deformedX / 300, deformedY / 300) + 1) / 2,
      oceanicRidges: Math.abs(window.simplex.noise2D(deformedX / 600, deformedY / 600)),
      thermalVents: Math.pow(Math.abs(window.simplex.noise2D(deformedX / 200, deformedY / 200)), 3),
      seaBedTexture: (window.simplex.noise2D(deformedX / 150, deformedY / 150) + 1) / 2
    };

    // Enhance grass variation
    const grassDetail = (window.simplex.noise2D(deformedX / 100, deformedY / 100) + 1) / 2;
    const grassTexture = (window.simplex.noise2D(deformedX / 30, deformedY / 30) + 1) / 2;
    
    // Snow variation
    const snowDetail = (window.simplex.noise2D(deformedX / 80, deformedY / 80) + 1) / 2;
    const snowDrift = (window.simplex.noise2D(deformedX / 40, deformedY / 40) + 1) / 2;
    const snowCrystals = (window.simplex.noise2D(deformedX / 20, deformedY / 20) + 1) / 2;
    const snowPowder = (window.simplex.noise2D(deformedX / 10, deformedY / 10) + 1) / 2;
    const snowRipples = Math.abs(window.simplex.noise2D(deformedX / 15, deformedY / 15));
    const snowPeaks = Math.pow(Math.abs(window.simplex.noise2D(deformedX / 25, deformedY / 25)), 2);
    
    // Combine all noise components
    let combinedNoise = (noiseHeight / amplitudeSum);
    combinedNoise = Math.pow(combinedNoise, 1.5);
    
    // Enhanced mountain and peak combination
    const mountainComponent = mountainNoise * 0.8 + secondaryMountainNoise * 0.4 + warpedRidge;
    const peakComponent = peakNoise * peakCluster * 0.6 + peakIntensity * 0.4;
    
    combinedNoise = combinedNoise * (1 + mountainComponent + detailNoise * 0.2);
    
    // Add dramatic peaks to high elevation areas
    if (combinedNoise > 0.7) {
      combinedNoise += peakComponent * 0.3;
      
      if (combinedNoise > 0.85) {
        // Extra sharp peaks at high elevations
        const supremePeak = Math.pow(peakNoise * peakCluster, 2) * 0.2;
        combinedNoise += supremePeak;
      }
    }

    // Enhanced water depth variation
    if (combinedNoise < 0.3) {
      const waterDepth = 0.3 - combinedNoise;
      
      // Deep ocean features
      if (waterDepth > 0.2) {
        combinedNoise -= waterLayers.oceanicRidges * 0.05;
        combinedNoise -= waterLayers.thermalVents * 0.03;
        
        // Create deep ocean trenches
        const trenchNoise = Math.pow(Math.abs(window.simplex.noise2D(deformedX / 800, deformedY / 800)), 3);
        combinedNoise -= trenchNoise * 0.08;
      }
      
      // Continental shelf features
      if (waterDepth > 0.15 && waterDepth < 0.25) {
        const shelfNoise = (window.simplex.noise2D(deformedX / 200, deformedY / 200) + 1) / 2;
        combinedNoise += (shelfNoise - 0.5) * 0.03;
      }
      
      // Mid-depth ocean features
      if (waterDepth > 0.1 && waterDepth < 0.2) {
        combinedNoise += (waterLayers.underwaterTerrain - 0.5) * 0.04;
        combinedNoise += (waterLayers.deepCurrents - 0.5) * 0.03;
        
        // Underwater plateaus
        const plateauNoise = Math.pow(Math.abs(window.simplex.noise2D(deformedX / 300, deformedY / 300)), 2);
        combinedNoise += plateauNoise * 0.02;
      }
      
      // Shallow water features
      if (waterDepth < 0.1) {
        const reefNoise = Math.pow(Math.abs(window.simplex.noise2D(deformedX / 100, deformedY / 100)), 2);
        const sandbarNoise = Math.pow(Math.abs(window.simplex.noise2D(deformedX / 150, deformedY / 150)), 3);
        
        combinedNoise += (waterLayers.surfaceWaves - 0.5) * 0.02;
        combinedNoise += (waterLayers.ripples - 0.5) * 0.01;
        combinedNoise += reefNoise * 0.015;
        combinedNoise += sandbarNoise * 0.02;
        
        // Extra detail for very shallow areas
        if (waterDepth < 0.05) {
          const tidalNoise = (window.simplex.noise2D(deformedX / 50, deformedY / 50) + 1) / 2;
          combinedNoise += (tidalNoise - 0.5) * 0.01;
          combinedNoise += (waterLayers.microWaves - 0.5) * 0.01;
        }
      }
      
      // Coastal features
      if (waterDepth < 0.08) {
        const coastalRocks = Math.pow(Math.abs(window.simplex.noise2D(deformedX / 40, deformedY / 40)), 3);
        const wavePattens = (window.simplex.noise2D(deformedX / 30, deformedY / 30) + 1) / 2;
        
        combinedNoise += coastalRocks * 0.02;
        combinedNoise += (wavePattens - 0.5) * 0.01;
      }
      
      // Seabed variation
      combinedNoise += (waterLayers.seaBedTexture - 0.5) * 0.02;
      
      // Smooth transition near shoreline
      if (waterDepth < 0.05) {
        const shorelineBlend = waterDepth / 0.05;
        const shoreDetail = (window.simplex.noise2D(deformedX / 20, deformedY / 20) + 1) / 2;
        
        combinedNoise = combinedNoise * shorelineBlend + 
                       (0.3 - 0.02 + shoreDetail * 0.02) * (1 - shorelineBlend);
      }
    }

    // Enhanced beach and coastal transition
    if (combinedNoise >= 0.3 && combinedNoise < 0.38) {
      // Create more natural beach slopes
      const beachSlope = (combinedNoise - 0.3) / 0.08;
      const beachNoise = (window.simplex.noise2D(deformedX / 40, deformedY / 40) + 1) / 2;
      
      // Add beach features
      combinedNoise += (beachNoise - 0.5) * 0.02;
      
      // Create dune formations
      if (beachSlope > 0.5) {
        const duneNoise = Math.pow(Math.abs(window.simplex.noise2D(deformedX / 100, deformedY / 100)), 2);
        combinedNoise += duneNoise * 0.03;
      }
      
      // Add tidal zone features
      if (beachSlope < 0.3) {
        const tidalNoise = (window.simplex.noise2D(deformedX / 30, deformedY / 30) + 1) / 2;
        combinedNoise += (tidalNoise - 0.5) * 0.01;
      }
    }

    // Grass areas enhancement
    if (combinedNoise > 0.35 && combinedNoise < 0.65) {
      combinedNoise += (grassDetail - 0.5) * 0.05;
      combinedNoise += (grassTexture - 0.5) * 0.03;
    }
    
    // Snow areas enhancement
    if (combinedNoise > 0.85) {
      // Base snow variation
      combinedNoise += (snowDetail - 0.5) * 0.08;
      combinedNoise += (snowDrift - 0.5) * 0.04;
      
      // Additional snow layers
      if (combinedNoise > 0.87) {
        combinedNoise += (snowCrystals - 0.5) * 0.03;
      }
      
      if (combinedNoise > 0.9) {
        combinedNoise += (snowPowder - 0.5) * 0.02;
        combinedNoise += snowRipples * 0.02;
      }
      
      if (combinedNoise > 0.93) {
        combinedNoise += snowPeaks * 0.03;
      }
      
      // Create sharper snow peaks with more detailed variations
      if (combinedNoise > 0.95) {
        const peakDetail = Math.pow(detailNoise, 3) * 0.15;
        const crystallineStructure = Math.pow(snowCrystals, 2) * 0.1;
        const windSwept = Math.abs(window.simplex.noise2D(deformedX / 5, deformedY / 5)) * 0.05;
        
        combinedNoise += peakDetail + crystallineStructure + windSwept;
      }
      
      // Extra crisp peaks at the very top
      if (combinedNoise > 0.97) {
        const supremePeak = Math.pow(snowPeaks, 3) * 0.08;
        const iceSpires = Math.pow(Math.abs(window.simplex.noise2D(deformedX / 8, deformedY / 8)), 4) * 0.1;
        
        combinedNoise += supremePeak + iceSpires;
      }
    }
    
    // Enhanced sand layers and coastal features
    if (combinedNoise > 0.3 && combinedNoise < 0.4) {
      // Sand detail layers
      const sandLayers = {
        baseTexture: (window.simplex.noise2D(deformedX / 30, deformedY / 30) + 1) / 2,
        fineSand: (window.simplex.noise2D(deformedX / 15, deformedY / 15) + 1) / 2,
        sandRipples: Math.abs(window.simplex.noise2D(deformedX / 20, deformedY / 20)),
        dunes: (window.simplex.noise2D(deformedX / 150, deformedY / 150) + 1) / 2,
        duneRidges: Math.abs(window.simplex.noise2D(deformedX / 80, deformedY / 80)),
        windPatterns: (window.simplex.noise2D(deformedX / 40, deformedY / 40) + 1) / 2,
        coastalDebris: (window.simplex.noise2D(deformedX / 10, deformedY / 10) + 1) / 2,
        shellDeposits: Math.pow(Math.abs(window.simplex.noise2D(deformedX / 8, deformedY / 8)), 2)
      };

      // Beach and coastal features
      if (combinedNoise < 0.33) {
        // Wet sand near water
        combinedNoise += (sandLayers.baseTexture - 0.5) * 0.02;
        combinedNoise += (sandLayers.fineSand - 0.5) * 0.01;
        // Subtle wave-created patterns
        combinedNoise += (sandLayers.sandRipples - 0.5) * 0.015;
        // Scattered shells and debris
        combinedNoise += (sandLayers.shellDeposits - 0.5) * 0.01;
      } 
      // Mid-beach features
      else if (combinedNoise < 0.36) {
        // Dry sand texture
        combinedNoise += (sandLayers.baseTexture - 0.5) * 0.03;
        // Wind-created ripples
        combinedNoise += (sandLayers.sandRipples - 0.5) * 0.02;
        // Small dune formation
        combinedNoise += (sandLayers.windPatterns - 0.5) * 0.025;
      } 
      // Upper beach and dune features
      else {
        // Large dune formations
        combinedNoise += (sandLayers.dunes - 0.5) * 0.04;
        // Dune ridges and peaks
        combinedNoise += (sandLayers.duneRidges - 0.5) * 0.035;
        // Complex wind patterns
        combinedNoise += (sandLayers.windPatterns - 0.5) * 0.03;
      }

      // Add varying granularity to sand
      const sandGrain = (window.simplex.noise2D(deformedX / 5, deformedY / 5) + 1) / 2;
      combinedNoise += (sandGrain - 0.5) * 0.01;
    }

    // Coastal transition zones
    if (combinedNoise > 0.28 && combinedNoise < 0.32) {
      const transitionNoise = (window.simplex.noise2D(deformedX / 25, deformedY / 25) + 1) / 2;
      const waterEdge = (window.simplex.noise2D(deformedX / 15, deformedY / 15) + 1) / 2;
      const tidalZone = Math.abs(window.simplex.noise2D(deformedX / 20, deformedY / 20));
      
      // Create more natural water-to-sand transition
      combinedNoise += (transitionNoise - 0.5) * 0.02;
      combinedNoise += (waterEdge - 0.5) * 0.015;
      combinedNoise += (tidalZone - 0.5) * 0.01;
    }

    // Enhance high mountain peaks
    if (combinedNoise > 0.7) {
      combinedNoise += Math.pow(detailNoise, 2) * 0.15;
    }
    
    return Math.min(combinedNoise * this.elevation, 1.0);
  }

  applyWavePropagation() {
    const tempHeightMap = new Float32Array(this.heightMap);
    const width = canvas.width;
    const height = canvas.height;
    
    for (let iter = 0; iter < this.iterationsCount; iter++) {
      for (let x = 1; x < width - 1; x++) {
        for (let y = 1; y < height - 1; y++) {
          const idx = y * width + x;
          const center = this.heightMap[idx];
          const left = this.heightMap[idx - 1];
          const right = this.heightMap[idx + 1];
          const top = this.heightMap[idx - width];
          const bottom = this.heightMap[idx + width];
          
          const topLeft = this.heightMap[idx - width - 1];
          const topRight = this.heightMap[idx - width + 1];
          const bottomLeft = this.heightMap[idx + width - 1];
          const bottomRight = this.heightMap[idx + width + 1];
          
          const averageHeight = (left + right + top + bottom + 
                               topLeft + topRight + bottomLeft + bottomRight) / 8;
          
          const erosionFactor = 0.1;
          const heightDiff = averageHeight - center;
          
          const slope = Math.abs(heightDiff);
          const erosionStrength = slope * erosionFactor;
          
          tempHeightMap[idx] = center + heightDiff * erosionStrength;
        }
      }
      
      this.heightMap.set(tempHeightMap);
    }
  }

  getColor(height) {
    for(let i = 0; i < this.colorPalette.length; i++) {
      if(height <= this.colorPalette[i].height) {
        return this.colorPalette[i].color;
      }
    }
    return this.colorPalette[this.colorPalette.length - 1].color;
  }

  generateRivers() {
    this.rivers = [];
    const width = canvas.width;
    const height = canvas.height;

    // Find potential starting points for rivers (high elevation points)
    const startPoints = [];
    for (let x = 1; x < width - 1; x++) {
      for (let y = 1; y < height - 1; y++) {
        const idx = y * width + x;
        if (this.heightMap[idx] > this.minHeightForRiverStart) {
          startPoints.push({ x, y });
        }
      }
    }

    // Randomly select starting points
    for (let i = 0; i < this.riverCount; i++) {
      if (startPoints.length === 0) break;
      
      const startIdx = Math.floor(Math.random() * startPoints.length);
      const start = startPoints.splice(startIdx, 1)[0];
      
      const river = this.generateRiverPath(start);
      if (river.length >= this.riverMinLength) {
        this.rivers.push(river);
      }
    }
  }

  generateRiverPath(start) {
    const width = canvas.width;
    const path = [start];
    let current = { ...start };
    const maxSteps = 2000; 
    let steps = 0;
    const waterLevel = 0.3;  
    let reachedWater = false;

    while (steps < maxSteps && !reachedWater) {
      steps++;
      
      const idx = current.y * width + current.x;
      const currentHeight = this.heightMap[idx];
      
      if (currentHeight <= waterLevel) {
        reachedWater = true;
        break;
      }

      let lowestHeight = currentHeight;
      let nextPos = null;
      let possibleMoves = [];
      
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          if (dx === 0 && dy === 0) continue;
          
          const newX = current.x + dx;
          const newY = current.y + dy;
          
          if (newX < 1 || newX >= width - 1 || newY < 1 || newY >= canvas.height - 1) continue;
          
          const newIdx = newY * width + newX;
          const height = this.heightMap[newIdx];
          
          if (height <= currentHeight) {
            possibleMoves.push({ pos: { x: newX, y: newY }, height: height });
          }
          
          if (height < lowestHeight) {
            lowestHeight = height;
            nextPos = { x: newX, y: newY };
          }
        }
      }
      
      if (!nextPos && possibleMoves.length > 0) {
        const randomMove = possibleMoves[Math.floor(Math.random() * possibleMoves.length)];
        nextPos = randomMove.pos;
      }
      
      if (!nextPos) {
        let bestDir = { x: 0, y: 0 };
        let lowestPoint = Number.MAX_VALUE;
        
        for (let searchX = -10; searchX <= 10; searchX++) {
          for (let searchY = -10; searchY <= 10; searchY++) {
            const checkX = current.x + searchX;
            const checkY = current.y + searchY;
            
            if (checkX < 1 || checkX >= width - 1 || checkY < 1 || checkY >= canvas.height - 1) continue;
            
            const checkIdx = checkY * width + checkX;
            if (this.heightMap[checkIdx] < lowestPoint) {
              lowestPoint = this.heightMap[checkIdx];
              bestDir = { x: Math.sign(searchX), y: Math.sign(searchY) };
            }
          }
        }
        
        nextPos = {
          x: current.x + bestDir.x,
          y: current.y + bestDir.y
        };
      }

      if (!nextPos || 
          nextPos.x < 1 || nextPos.x >= width - 1 || 
          nextPos.y < 1 || nextPos.y >= canvas.height - 1) {
        break;
      }

      path.push(nextPos);
      current = nextPos;
    }

    return reachedWater ? path : [];
  }

  drawRivers() {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2;

    for (const river of this.rivers) {
      ctx.beginPath();
      ctx.moveTo(river[0].x, river[0].y);
      
      for (let i = 1; i < river.length; i++) {
        const idx = river[i].y * canvas.width + river[i].x;
        const height = this.heightMap[idx];
        
        if (height > 0.85) {
          ctx.strokeStyle = '#b3e0ff'; 
        } else {
          ctx.strokeStyle = '#4d88ff'; 
        }
        
        ctx.lineTo(river[i].x, river[i].y);
        ctx.stroke();
        
        if (i < river.length - 1) {
          ctx.beginPath();
          ctx.moveTo(river[i].x, river[i].y);
        }
      }
    }
  }

  async loadImageAsTerrain(imageFile) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        // Create a temporary canvas to process the image
        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = canvas.width;
        tempCanvas.height = canvas.height;
        const tempCtx = tempCanvas.getContext('2d');
        
        // Draw and scale the image to fit our canvas size
        tempCtx.drawImage(img, 0, 0, canvas.width, canvas.height);
        
        // Get image data
        const imageData = tempCtx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imageData.data;
        
        // Convert image to height map
        for(let i = 0; i < data.length; i += 4) {
          const idx = i / 4;
          // Use grayscale conversion formula
          const height = (data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114) / 255;
          this.heightMap[idx] = height;
        }
        
        // Apply our terrain generation effects
        this.applyWavePropagation();
        
        // Render the terrain
        for(let x = 0; x < canvas.width; x++) {
          for(let y = 0; y < canvas.height; y++) {
            const idx = y * canvas.width + x;
            ctx.fillStyle = this.getColor(this.heightMap[idx]);
            ctx.fillRect(x, y, 1, 1);
          }
        }
        
        // Generate and draw rivers
        this.generateRivers();
        this.drawRivers();
        
        // Update 3D view
        viewer.createTerrain(this.heightMap, canvas.width, canvas.height);
        
        resolve();
      };
      
      img.onerror = reject;
      
      // Read the image file
      const reader = new FileReader();
      reader.onload = (e) => {
        img.src = e.target.result;
      };
      reader.readAsDataURL(imageFile);
    });
  }

  generate() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    window.simplex = new SimplexNoise();
    
    for(let x = 0; x < canvas.width; x++) {
      for(let y = 0; y < canvas.height; y++) {
        const idx = y * canvas.width + x;
        this.heightMap[idx] = this.generateNoise(x, y);
      }
    }

    this.applyWavePropagation();

    for(let x = 0; x < canvas.width; x++) {
      for(let y = 0; y < canvas.height; y++) {
        const idx = y * canvas.width + x;
        ctx.fillStyle = this.getColor(this.heightMap[idx]);
        ctx.fillRect(x, y, 1, 1);
      }
    }

    this.generateRivers();
    this.drawRivers();

    viewer.createTerrain(this.heightMap, canvas.width, canvas.height);
  }
}

const terrain = new TerrainGenerator();
terrain.generate();

regenerateBtn.addEventListener('click', () => {
  terrain.generate();
});

copyBtn.addEventListener('click', async () => {
  try {
    canvas.toBlob(async (blob) => {
      const item = new ClipboardItem({ 'image/png': blob });
      await navigator.clipboard.write([item]);
    });
  } catch (err) {
    console.error('Failed to copy to clipboard:', err);
  }
});

uploadBtn.addEventListener('click', () => {
  imageInput.click();
});

imageInput.addEventListener('change', async (e) => {
  if (e.target.files && e.target.files[0]) {
    try {
      await terrain.loadImageAsTerrain(e.target.files[0]);
    } catch (err) {
      console.error('Failed to load image:', err);
    }
  }
});