// Global variables
let productivityData = [];
let utilizationDoughnutChart = null;
let agentProductivityChart = null;
let towerMonthlyTrendsChart = null;

// Constants for productivity calculations
const TARGET_MONTHLY_PRODUCTIVITY = 140; // Target monthly hours

// Helper function to sort months chronologically
function sortMonthsChronologically(months) {
    return months.sort((a, b) => {
        // Convert month strings to comparable dates
        const parseMonth = (monthStr) => {
            // Handle formats like "Jan-25", "Feb-25", "2025-01", "202501", etc.
            let year, month;
            
            if (monthStr.includes('-')) {
                const parts = monthStr.split('-');
                if (parts[0].length === 3) {
                    // Format: "Jan-25"
                    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
                    month = monthNames.indexOf(parts[0]) + 1;
                    year = parseInt('20' + parts[1]); // Convert "25" to "2025"
                } else {
                    // Format: "2025-01"
                    year = parseInt(parts[0]);
                    month = parseInt(parts[1]);
                }
            } else if (monthStr.length === 6) {
                // Format: "202501"
                year = parseInt(monthStr.substring(0, 4));
                month = parseInt(monthStr.substring(4, 6));
            } else {
                // Try to parse as-is
                return new Date(monthStr);
            }
            
            return new Date(year, month - 1); // month-1 because Date uses 0-based months
        };
        
        return parseMonth(a) - parseMonth(b);
    });
}

// Initialize the dashboard when page loads
document.addEventListener('DOMContentLoaded', function() {
    console.log('🎯 Productivity Dashboard Initialized');
    
    // Set up file upload handler
    const fileInput = document.getElementById('csv-upload');
    const uploadArea = document.getElementById('upload-area');
    
    fileInput.addEventListener('change', handleFileUpload);
    
    // Set up drag and drop functionality
    if (uploadArea) {
        uploadArea.addEventListener('dragover', handleDragOver);
        uploadArea.addEventListener('dragleave', handleDragLeave);
        uploadArea.addEventListener('drop', handleDrop);
    }
    
    // Set up filter handlers
    const towerFilter = document.getElementById('tower-filter');
    const monthFilter = document.getElementById('month-filter');
    
    if (towerFilter) towerFilter.addEventListener('change', updateDashboard);
    if (monthFilter) monthFilter.addEventListener('change', updateDashboard);
});

// Handle drag and drop events
function handleDragOver(event) {
    event.preventDefault();
    event.stopPropagation();
    const uploadArea = document.getElementById('upload-area');
    uploadArea.style.borderColor = '#667eea';
    uploadArea.style.backgroundColor = 'rgba(102, 126, 234, 0.05)';
}

function handleDragLeave(event) {
    event.preventDefault();
    event.stopPropagation();
    const uploadArea = document.getElementById('upload-area');
    uploadArea.style.borderColor = '#cbd5e1';
    uploadArea.style.backgroundColor = 'rgba(255, 255, 255, 0.9)';
}

function handleDrop(event) {
    event.preventDefault();
    event.stopPropagation();
    
    const uploadArea = document.getElementById('upload-area');
    uploadArea.style.borderColor = '#cbd5e1';
    uploadArea.style.backgroundColor = 'rgba(255, 255, 255, 0.9)';
    
    const files = event.dataTransfer.files;
    if (files.length > 0) {
        const file = files[0];
        // Trigger the same processing as file input
        processFile(file);
    }
}

// Handle CSV file upload
function handleFileUpload(event) {
    const file = event.target.files[0];
    if (file) {
        processFile(file);
    }
}

// Process uploaded file (common function for both drag-drop and file input)
function processFile(file) {
    const statusDiv = document.getElementById('upload-status');
    
    console.log('🔄 Processing file:', file.name, 'Size:', file.size, 'bytes');
    
    // Validate file type
    if (!file.name.toLowerCase().endsWith('.csv')) {
        statusDiv.innerHTML = `
            <div class="alert alert-danger">
                <i class="fas fa-times"></i> 
                <strong>Invalid File Type!</strong> Please select a CSV file. 
                <br><small>Selected: ${file.name}</small>
            </div>
        `;
        return;
    }
    
    // Validate file size (limit to 50MB)
    if (file.size > 50 * 1024 * 1024) {
        statusDiv.innerHTML = `
            <div class="alert alert-danger">
                <i class="fas fa-times"></i> 
                <strong>File Too Large!</strong> Please select a file smaller than 50MB. 
                <br><small>File size: ${(file.size / (1024 * 1024)).toFixed(2)} MB</small>
            </div>
        `;
        return;
    }
    
    // Show processing status
    statusDiv.innerHTML = `
        <div class="alert alert-info">
            <i class="fas fa-spinner fa-spin"></i> 
            Processing CSV file: <strong>${file.name}</strong>...
        </div>
    `;
    
    // Parse CSV file with enhanced error handling
    Papa.parse(file, {
        header: true,
        skipEmptyLines: true,
        complete: function(results) {
            console.log('📁 CSV file parsed successfully:', results.data.length, 'rows');
            
            if (results.errors && results.errors.length > 0) {
                console.warn('⚠️ CSV parsing warnings:', results.errors);
            }
            
            if (results.data.length === 0) {
                statusDiv.innerHTML = `
                    <div class="alert alert-warning">
                        <i class="fas fa-exclamation-triangle"></i> 
                        <strong>Empty File!</strong> The CSV file appears to be empty or contains no valid data rows.
                    </div>
                `;
                return;
            }
            
            processCSVData(results.data);
        },
        error: function(error) {
            console.error('❌ CSV parsing error:', error);
            statusDiv.innerHTML = `
                <div class="alert alert-danger">
                    <i class="fas fa-times"></i> 
                    <strong>Error parsing CSV file!</strong> 
                    <br><small>${error.message}</small>
                    <br><small>Please ensure your file is a valid CSV format.</small>
                </div>
            `;
        }
    });
}

// Process the parsed CSV data
function processCSVData(rawData) {
    const statusDiv = document.getElementById('upload-status');
    
    try {
        console.log('🔄 Processing CSV data...');
        
        // Get column headers
        const headers = Object.keys(rawData[0] || {});
        console.log('📋 CSV Headers:', headers);
        
        // Map required columns (user specifications)
        const monthColumn = headers[0]; // Column #1 should be month
        const towerColumn = findColumn(headers, ['tower_name']);
        const resolverColumn = findColumn(headers, ['resolved_by_name', 'resolver_name', 'resolved_by', 'assignee']);
        const timeColumn = findColumn(headers, ['time']);
        
        console.log('🔍 Column mapping:', {
            month: monthColumn,
            tower: towerColumn,
            resolver: resolverColumn,
            time: timeColumn
        });
        
        // Validate required columns
        if (!towerColumn || !resolverColumn || !timeColumn) {
            throw new Error('Required columns not found. Need: tower_name, resolver name, and time columns.');
        }
        
        // Process each row
        productivityData = rawData
            .filter(row => row[monthColumn] && row[towerColumn] && row[resolverColumn] && row[timeColumn])
            .map(row => ({
                month: row[monthColumn].trim(),
                tower: row[towerColumn].trim(),
                resolver: row[resolverColumn].trim(),
                time: parseFloat(row[timeColumn]) || 0
            }))
            .filter(row => row.time > 0); // Only include rows with valid time data
        
        console.log('✅ Processed', productivityData.length, 'valid records');
        
        if (productivityData.length === 0) {
            throw new Error('No valid data rows found in the CSV file.');
        }
        
        // Update UI
        statusDiv.innerHTML = `<div class="alert alert-success"><i class="fas fa-check"></i> Successfully loaded ${productivityData.length} records</div>`;
        
        // Show dashboard sections
        document.getElementById('filters-section').style.display = 'block';
        document.getElementById('metrics-section').style.display = 'block';
        document.getElementById('charts-section').style.display = 'block';
        document.getElementById('agent-productivity-section').style.display = 'block';
        document.getElementById('tower-monthly-trends-section').style.display = 'block';
        
        // Populate filters
        populateFilters();
        
        // Populate resolver dropdown
        populateResolverDropdown();
        
        // Update dashboard with initial data
        updateDashboard();
        
        // Initialize tower monthly trends chart
        updateTowerMonthlyTrendsChart();
        
    } catch (error) {
        console.error('❌ Data processing error:', error);
        statusDiv.innerHTML = `<div class="alert alert-danger"><i class="fas fa-times"></i> ${error.message}</div>`;
    }
}

// Find column by possible names
function findColumn(headers, possibleNames) {
    return headers.find(header => 
        possibleNames.some(name => 
            header.toLowerCase().includes(name.toLowerCase())
        )
    );
}

// Populate filter dropdowns
function populateFilters() {
    // Get unique towers
    const towers = [...new Set(productivityData.map(row => row.tower))].sort();
    const towerFilter = document.getElementById('tower-filter');
    towerFilter.innerHTML = '<option value="">All Towers</option>';
    towers.forEach(tower => {
        towerFilter.innerHTML += `<option value="${tower}">${tower}</option>`;
    });
    
    // Get unique months
    const months = sortMonthsChronologically([...new Set(productivityData.map(row => row.month))]);
    const monthFilter = document.getElementById('month-filter');
    monthFilter.innerHTML = '<option value="">All Months</option>';
    months.forEach(month => {
        monthFilter.innerHTML += `<option value="${month}">${month}</option>`;
    });
    
    console.log('🔄 Filters populated:', { towers: towers.length, months: months.length });
}

// Populate resolver dropdown for agent productivity analysis
function populateResolverDropdown() {
    // Get unique resolvers
    const resolvers = [...new Set(productivityData.map(row => row.resolver))]
        .filter(resolver => resolver && resolver.trim() !== '')
        .sort();
    
    const resolverSelect = document.getElementById('resolver-select');
    if (resolverSelect) {
        resolverSelect.innerHTML = '<option value="">Choose a resolver...</option>';
        
        resolvers.forEach(resolver => {
            resolverSelect.innerHTML += `<option value="${resolver}">${resolver}</option>`;
        });
        
        console.log('👤 Resolver dropdown populated with', resolvers.length, 'resolvers');
    }
}

// Update dashboard based on current filters
function updateDashboard() {
    if (productivityData.length === 0) return;
    
    const selectedTower = document.getElementById('tower-filter').value;
    const selectedMonth = document.getElementById('month-filter').value;
    
    console.log('🔄 Updating dashboard with filters:', { tower: selectedTower || 'All', month: selectedMonth || 'All' });
    
    // Filter data based on selections
    let filteredData = productivityData;
    
    if (selectedTower) {
        filteredData = filteredData.filter(row => row.tower === selectedTower);
    }
    
    if (selectedMonth) {
        filteredData = filteredData.filter(row => row.month === selectedMonth);
    }
    
    console.log('📊 Filtered data:', filteredData.length, 'records');
    
    // Update Section 1: Key Metrics
    updateMetrics(filteredData);
    
    // Update Detailed Productivity Report
    updateDetailedProductivityReport(filteredData);
}

// Update key metrics (Section 1)
function updateMetrics(data) {
    // Total Incidents Handled
    const totalIncidents = data.length;
    
    // Total Resolvers (unique count)
    const totalResolvers = new Set(data.map(row => row.resolver)).size;
    
    // Total Productivity Hours (sum of time column)
    const totalHours = Math.round(data.reduce((sum, row) => sum + row.time, 0) * 10) / 10;
    
    // Average Productivity Per Resource Per Month
    const uniqueMonths = new Set(data.map(row => row.month)).size;
    const avgProductivityPerResourcePerMonth = totalResolvers > 0 && uniqueMonths > 0 
        ? Math.round((totalHours / (totalResolvers * uniqueMonths)) * 10) / 10
        : 0;
    
    // Average Utilization % = Avg.Productivity per resource per Month / 160
    const avgUtilizationPercent = avgProductivityPerResourcePerMonth > 0 
        ? Math.round((avgProductivityPerResourcePerMonth / TARGET_MONTHLY_PRODUCTIVITY) * 100)
        : 0;
    
    // Update UI
    document.getElementById('total-incidents').textContent = totalIncidents.toLocaleString();
    document.getElementById('total-resolvers').textContent = totalResolvers.toLocaleString();
    document.getElementById('total-hours').textContent = totalHours.toLocaleString() + 'h';
    document.getElementById('avg-productivity-per-resource').textContent = avgProductivityPerResourcePerMonth.toLocaleString() + 'h';
    
    // Update utilization doughnut chart
    updateUtilizationDoughnut(avgUtilizationPercent);
    
    console.log('📈 Metrics updated:', { 
        incidents: totalIncidents, 
        resolvers: totalResolvers, 
        hours: totalHours,
        avgPerResourcePerMonth: avgProductivityPerResourcePerMonth,
        avgUtilizationPercent: avgUtilizationPercent
    });
}



// Create month-wise data for a specific tower
function createMonthWiseData(tower) {
    const data = productivityData.filter(row => row.tower === tower);
    const monthlyData = {};
    
    data.forEach(row => {
        if (!monthlyData[row.month]) {
            monthlyData[row.month] = { hours: 0, incidents: 0 };
        }
        monthlyData[row.month].hours += row.time;
        monthlyData[row.month].incidents += 1;
    });
    
    const labels = Object.keys(monthlyData).sort();
    return {
        labels,
        hours: labels.map(month => Math.round(monthlyData[month].hours * 10) / 10),
        incidents: labels.map(month => monthlyData[month].incidents)
    };
}

// Create tower-wise data for a specific month
function createTowerWiseData(month) {
    const data = productivityData.filter(row => row.month === month);
    const towerData = {};
    
    data.forEach(row => {
        if (!towerData[row.tower]) {
            towerData[row.tower] = { hours: 0, incidents: 0 };
        }
        towerData[row.tower].hours += row.time;
        towerData[row.tower].incidents += 1;
    });
    
    const labels = Object.keys(towerData).sort();
    return {
        labels,
        hours: labels.map(tower => Math.round(towerData[tower].hours * 10) / 10),
        incidents: labels.map(tower => towerData[tower].incidents)
    };
}

// Create resolver data for specific tower and month
function createResolverData(tower, month) {
    const data = productivityData.filter(row => row.tower === tower && row.month === month);
    const resolverData = {};
    
    data.forEach(row => {
        if (!resolverData[row.resolver]) {
            resolverData[row.resolver] = { hours: 0, incidents: 0 };
        }
        resolverData[row.resolver].hours += row.time;
        resolverData[row.resolver].incidents += 1;
    });
    
    const labels = Object.keys(resolverData).sort();
    return {
        labels,
        hours: labels.map(resolver => Math.round(resolverData[resolver].hours * 10) / 10),
        incidents: labels.map(resolver => resolverData[resolver].incidents)
    };
}

// Create overall monthly trend
function createOverallMonthlyTrend() {
    const monthlyData = {};
    
    productivityData.forEach(row => {
        if (!monthlyData[row.month]) {
            monthlyData[row.month] = { hours: 0, incidents: 0 };
        }
        monthlyData[row.month].hours += row.time;
        monthlyData[row.month].incidents += 1;
    });
    
    const labels = Object.keys(monthlyData).sort();
    return {
        labels,
        hours: labels.map(month => Math.round(monthlyData[month].hours * 10) / 10),
        incidents: labels.map(month => monthlyData[month].incidents)
    };
}

// Update detailed productivity report with user's exact calculation formulas
function updateDetailedProductivityReport(filteredData) {
    const tableBody = document.getElementById('productivity-report-table');
    
    if (!filteredData || filteredData.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="8" class="text-center text-muted py-4">
                    <i class="fas fa-info-circle"></i> No data available for selected filters
                </td>
            </tr>
        `;
        return;
    }
    
    // Calculate productivity data per resolver
    const resolverStats = {};
    
    filteredData.forEach(row => {
        if (!resolverStats[row.resolver]) {
            resolverStats[row.resolver] = {
                totalIncidents: 0,
                totalTime: 0,
                monthsWorked: new Set()
            };
        }
        
        resolverStats[row.resolver].totalIncidents += 1;
        resolverStats[row.resolver].totalTime += row.time;
        resolverStats[row.resolver].monthsWorked.add(row.month);
    });
    
    // Calculate productivity metrics for each resolver
    const productivityReport = Object.keys(resolverStats)
        .map(resolver => {
            const stats = resolverStats[resolver];
            const numberOfMonths = stats.monthsWorked.size;
            
            // User's exact formulas:
            // Actual Monthly Productivity = (total time taken)/Number of Months
            const actualMonthlyProductivity = numberOfMonths > 0 ? stats.totalTime / numberOfMonths : 0;
            
            // Utilization % = (Actual Monthly Productivity / Target Monthly Productivity)*100
            const utilizationPercent = (actualMonthlyProductivity / TARGET_MONTHLY_PRODUCTIVITY) * 100;
            
            // Determine status based on utilization
            let status = 'Optimal';
            let statusClass = 'success';
            
            if (utilizationPercent < 70) {
                status = 'Under-utilized';
                statusClass = 'warning';
            } else if (utilizationPercent > 120) {
                status = 'Over-utilized';
                statusClass = 'danger';
            } else if (utilizationPercent < 85) {
                status = 'Low';
                statusClass = 'info';
            }
            
            return {
                resolver,
                totalIncidents: stats.totalIncidents,
                totalTime: Math.round(stats.totalTime * 10) / 10,
                numberOfMonths,
                actualMonthlyProductivity: Math.round(actualMonthlyProductivity * 10) / 10,
                utilizationPercent: Math.round(utilizationPercent),
                status,
                statusClass
            };
        })
        .sort((a, b) => b.utilizationPercent - a.utilizationPercent); // Sort by utilization descending
    
    // Generate table rows
    tableBody.innerHTML = productivityReport.map(resolver => `
        <tr>
            <td><strong>${resolver.resolver}</strong></td>
            <td>${resolver.totalIncidents}</td>
            <td>${resolver.totalTime}h</td>
            <td>${resolver.numberOfMonths}</td>
            <td><strong>${resolver.actualMonthlyProductivity}h</strong></td>
            <td>${TARGET_MONTHLY_PRODUCTIVITY}h</td>
            <td><strong>${resolver.utilizationPercent}%</strong></td>
            <td><span class="badge bg-${resolver.statusClass}">${resolver.status}</span></td>
        </tr>
    `).join('');
    
    console.log('📊 Detailed productivity report updated with', productivityReport.length, 'resolvers');
}

// Update utilization doughnut chart
function updateUtilizationDoughnut(utilizationPercent) {
    const canvas = document.getElementById('utilization-doughnut');
    const centerText = document.getElementById('utilization-center-text');
    
    if (!canvas || !centerText) {
        console.error('Utilization chart elements not found');
        return;
    }
    
    // Update center text
    centerText.textContent = utilizationPercent + '%';
    
    // Destroy existing chart
    if (utilizationDoughnutChart) {
        utilizationDoughnutChart.destroy();
    }
    
    // Determine colors based on utilization level
    let chartColor, backgroundColor;
    if (utilizationPercent < 70) {
        chartColor = '#ffc107'; // Warning yellow
        backgroundColor = '#fff3cd';
    } else if (utilizationPercent > 120) {
        chartColor = '#dc3545'; // Danger red
        backgroundColor = '#f8d7da';
    } else {
        chartColor = '#28a745'; // Success green
        backgroundColor = '#d4edda';
    }
    
    const ctx = canvas.getContext('2d');
    
    // Create doughnut chart
    utilizationDoughnutChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            datasets: [{
                data: [utilizationPercent, Math.max(0, 100 - utilizationPercent)],
                backgroundColor: [chartColor, '#e9ecef'],
                borderWidth: 0,
                cutout: '70%'
            }]
        },
        options: {
            responsive: false,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    enabled: false
                }
            },
            elements: {
                arc: {
                    borderRadius: 4
                }
            },
            animation: {
                animateRotate: true,
                duration: 1000
            }
        }
    });
    
    console.log('🍩 Utilization doughnut chart updated:', utilizationPercent + '%');
}

// Update agent productivity chart based on selected resolver
function updateAgentProductivityChart() {
    const selectedResolver = document.getElementById('resolver-select').value;
    const chartContainer = document.getElementById('agent-chart-container');
    const placeholder = document.getElementById('agent-chart-placeholder');
    
    if (!selectedResolver) {
        // Show placeholder, hide chart
        chartContainer.style.display = 'none';
        placeholder.style.display = 'block';
        
        // Destroy existing chart
        if (agentProductivityChart) {
            agentProductivityChart.destroy();
            agentProductivityChart = null;
        }
        return;
    }
    
    console.log('📊 Creating agent productivity chart for:', selectedResolver);
    
    // Filter data for selected resolver
    const resolverData = productivityData.filter(row => row.resolver === selectedResolver);
    
    if (resolverData.length === 0) {
        console.log('No data found for resolver:', selectedResolver);
        return;
    }
    
    // Calculate month-wise utilization for this resolver
    const monthlyStats = {};
    
    resolverData.forEach(row => {
        if (!monthlyStats[row.month]) {
            monthlyStats[row.month] = {
                totalHours: 0,
                incidents: 0
            };
        }
        monthlyStats[row.month].totalHours += row.time;
        monthlyStats[row.month].incidents += 1;
    });
    
    // Convert to sorted arrays and calculate utilization
    const months = sortMonthsChronologically(Object.keys(monthlyStats));
    const utilizationData = months.map(month => {
        const monthlyHours = monthlyStats[month].totalHours;
        const utilizationPercent = Math.round((monthlyHours / TARGET_MONTHLY_PRODUCTIVITY) * 100);
        return {
            month,
            hours: Math.round(monthlyHours * 10) / 10,
            utilization: utilizationPercent,
            incidents: monthlyStats[month].incidents
        };
    });
    
    // Show chart, hide placeholder
    chartContainer.style.display = 'block';
    placeholder.style.display = 'none';
    
    // Create the chart
    const canvas = document.getElementById('agent-productivity-chart');
    const ctx = canvas.getContext('2d');
    
    // Destroy existing chart
    if (agentProductivityChart) {
        agentProductivityChart.destroy();
    }
    
    // Create new chart
    agentProductivityChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: months,
            datasets: [{
                label: 'Utilization %',
                data: utilizationData.map(d => d.utilization),
                borderColor: '#007bff',
                backgroundColor: 'rgba(0, 123, 255, 0.1)',
                borderWidth: 3,
                fill: true,
                tension: 0.4,
                pointRadius: 6,
                pointHoverRadius: 8,
                pointBackgroundColor: '#007bff',
                pointBorderColor: '#ffffff',
                pointBorderWidth: 2
            }, {
                label: 'Target (100%)',
                data: new Array(months.length).fill(100),
                borderColor: '#dc3545',
                backgroundColor: 'transparent',
                borderDash: [5, 5],
                pointRadius: 0,
                borderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                title: {
                    display: true,
                    text: `${selectedResolver} - Monthly Utilization Trend`,
                    font: {
                        size: 16,
                        weight: 'bold'
                    }
                },
                legend: {
                    display: true,
                    position: 'top'
                },
                tooltip: {
                    callbacks: {
                        afterLabel: function(context) {
                            const dataIndex = context.dataIndex;
                            const monthData = utilizationData[dataIndex];
                            return [
                                `Hours: ${monthData.hours}h`,
                                `Incidents: ${monthData.incidents}`
                            ];
                        }
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    title: {
                        display: true,
                        text: 'Utilization %'
                    },
                    ticks: {
                        callback: function(value) {
                            return value + '%';
                        }
                    }
                },
                x: {
                    title: {
                        display: true,
                        text: 'Month'
                    }
                }
            },
            elements: {
                point: {
                    hoverRadius: 8
                }
            }
        }
    });
    
    console.log('✅ Agent productivity chart created for', selectedResolver, 'with', utilizationData.length, 'months');
}

// Update tower monthly trends chart based on selected view type
function updateTowerMonthlyTrendsChart() {
    if (!productivityData || productivityData.length === 0) {
        console.log('⚠️ No data available for tower monthly trends');
        return;
    }
    
    const viewType = document.getElementById('trend-view-select').value;
    const canvas = document.getElementById('tower-monthly-trends-chart');
    const ctx = canvas.getContext('2d');
    
    console.log('📊 Creating tower monthly trends chart:', viewType);
    
    // Destroy existing chart
    if (towerMonthlyTrendsChart) {
        towerMonthlyTrendsChart.destroy();
    }
    
    let chartData, chartTitle, xAxisLabel;
    
    if (viewType === 'tower-wise') {
        // Tower-wise utilization
        const towerStats = {};
        
        productivityData.forEach(row => {
            if (!towerStats[row.tower]) {
                towerStats[row.tower] = {
                    totalHours: 0,
                    totalResolvers: new Set(),
                    totalMonths: new Set()
                };
            }
            towerStats[row.tower].totalHours += row.time;
            towerStats[row.tower].totalResolvers.add(row.resolver);
            towerStats[row.tower].totalMonths.add(row.month);
        });
        
        const towers = Object.keys(towerStats).sort();
        const utilizationData = towers.map(tower => {
            const stats = towerStats[tower];
            const resolverCount = stats.totalResolvers.size;
            const monthCount = stats.totalMonths.size;
            // Average utilization per resolver per month for this tower
            const avgUtilization = resolverCount > 0 && monthCount > 0 
                ? Math.round((stats.totalHours / (resolverCount * monthCount) / TARGET_MONTHLY_PRODUCTIVITY) * 100)
                : 0;
            return avgUtilization;
        });
        
        chartData = {
            labels: towers,
            datasets: [{
                label: 'Average Utilization %',
                data: utilizationData,
                backgroundColor: towers.map(tower => {
                    const utilization = utilizationData[towers.indexOf(tower)];
                    if (utilization < 70) return 'rgba(255, 193, 7, 0.8)';
                    if (utilization > 120) return 'rgba(220, 53, 69, 0.8)';
                    return 'rgba(40, 167, 69, 0.8)';
                }),
                borderColor: towers.map(tower => {
                    const utilization = utilizationData[towers.indexOf(tower)];
                    if (utilization < 70) return 'rgba(255, 193, 7, 1)';
                    if (utilization > 120) return 'rgba(220, 53, 69, 1)';
                    return 'rgba(40, 167, 69, 1)';
                }),
                borderWidth: 2,
                borderRadius: 4
            }]
        };
        
        chartTitle = 'Tower-wise Average Utilization %';
        xAxisLabel = 'Towers';
        
    } else {
        // Monthly utilization
        const monthlyStats = {};
        
        productivityData.forEach(row => {
            if (!monthlyStats[row.month]) {
                monthlyStats[row.month] = {
                    totalHours: 0,
                    totalResolvers: new Set()
                };
            }
            monthlyStats[row.month].totalHours += row.time;
            monthlyStats[row.month].totalResolvers.add(row.resolver);
        });
        
        const months = sortMonthsChronologically(Object.keys(monthlyStats));
        const utilizationData = months.map(month => {
            const stats = monthlyStats[month];
            const resolverCount = stats.totalResolvers.size;
            // Average utilization per resolver for this month
            const avgUtilization = resolverCount > 0 
                ? Math.round((stats.totalHours / resolverCount / TARGET_MONTHLY_PRODUCTIVITY) * 100)
                : 0;
            return avgUtilization;
        });
        
        chartData = {
            labels: months,
            datasets: [{
                label: 'Average Utilization %',
                data: utilizationData,
                backgroundColor: months.map(month => {
                    const utilization = utilizationData[months.indexOf(month)];
                    if (utilization < 70) return 'rgba(255, 193, 7, 0.8)';
                    if (utilization > 120) return 'rgba(220, 53, 69, 0.8)';
                    return 'rgba(40, 167, 69, 0.8)';
                }),
                borderColor: months.map(month => {
                    const utilization = utilizationData[months.indexOf(month)];
                    if (utilization < 70) return 'rgba(255, 193, 7, 1)';
                    if (utilization > 120) return 'rgba(220, 53, 69, 1)';
                    return 'rgba(40, 167, 69, 1)';
                }),
                borderWidth: 2,
                borderRadius: 4
            }]
        };
        
        chartTitle = 'Monthly Average Utilization Trends';
        xAxisLabel = 'Months';
    }
    
    // Create new bar chart
    towerMonthlyTrendsChart = new Chart(ctx, {
        type: 'bar',
        data: chartData,
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                title: {
                    display: true,
                    text: chartTitle,
                    font: {
                        size: 16,
                        weight: 'bold'
                    }
                },
                legend: {
                    display: true,
                    position: 'top'
                },
                tooltip: {
                    callbacks: {
                        afterLabel: function(context) {
                            const value = context.parsed.y;
                            let status = 'Optimal';
                            if (value < 70) status = 'Under-utilized';
                            else if (value > 120) status = 'Over-utilized';
                            return `Status: ${status}`;
                        }
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    title: {
                        display: true,
                        text: 'Utilization %'
                    },
                    ticks: {
                        callback: function(value) {
                            return value + '%';
                        }
                    },
                    grid: {
                        color: 'rgba(0, 0, 0, 0.1)'
                    }
                },
                x: {
                    title: {
                        display: true,
                        text: xAxisLabel
                    },
                    grid: {
                        display: false
                    }
                }
            },
            elements: {
                bar: {
                    borderSkipped: false
                }
            }
        }
    });
    
    console.log('✅ Tower monthly trends chart created:', chartTitle);
}
