// Ops360 Dashboard JavaScript
let csvData = [];
let processedData = {};
let charts = {};

// Helper function to convert month string to readable format
function formatMonth(monthStr) {
    if (!monthStr) return monthStr;
    
    // Handle different month formats
    let year, month;
    
    if (monthStr.includes('-')) {
        [year, month] = monthStr.split('-');
    } else if (monthStr.length === 6) {
        // Format: 202401
        year = monthStr.substring(0, 4);
        month = monthStr.substring(4, 6);
    } else {
        return monthStr; // Return as-is if format is unrecognized
    }
    
    const monthNames = [
        'January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December'
    ];
    
    const monthIndex = parseInt(month) - 1;
    if (monthIndex >= 0 && monthIndex < 12) {
        return `${monthNames[monthIndex]} ${year}`;
    }
    
    return monthStr; // Return original if parsing fails
}

// Helper function to sort months chronologically
function sortMonths(months) {
    return months.sort((a, b) => {
        // Convert month strings to comparable format
        const getComparableDate = (monthStr) => {
            if (monthStr.includes('-')) {
                return new Date(monthStr + '-01');
            }
            return new Date(monthStr);
        };
        
        return getComparableDate(a) - getComparableDate(b);
    });
}

// Initialize dashboard
document.addEventListener('DOMContentLoaded', function() {
    showPage('upload');
    initializeCharts();
});

// Page navigation
function showPage(pageId) {
    // Hide all pages
    const pages = document.querySelectorAll('.page-content');
    pages.forEach(page => page.style.display = 'none');
    
    // Show selected page
    document.getElementById(pageId + '-page').style.display = 'block';
    
    // Update navigation state
    document.querySelectorAll('.nav-link').forEach(link => {
        link.classList.remove('active');
    });
}

// File upload handler
function handleFileUpload(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    const statusDiv = document.getElementById('upload-status');
    statusDiv.innerHTML = '<div class="alert alert-info"><i class="fas fa-spinner fa-spin"></i> Uploading and parsing CSV...</div>';
    
    Papa.parse(file, {
        header: true,
        complete: function(results) {
            csvData = results.data.filter(row => row.month && row.month.trim()); // Remove empty rows
            statusDiv.innerHTML = `<div class="alert alert-success"><i class="fas fa-check"></i> Successfully loaded ${csvData.length} records</div>`;
            displayDataPreview();
        },
        error: function(error) {
            statusDiv.innerHTML = `<div class="alert alert-danger"><i class="fas fa-exclamation-triangle"></i> Error: ${error.message}</div>`;
        }
    });
}

// Display data preview
function displayDataPreview() {
    if (csvData.length === 0) return;
    
    const previewDiv = document.getElementById('data-preview');
    const sample = csvData.slice(0, 5);
    
    let html = '<h6>Data Preview (First 5 records):</h6><div class="table-responsive"><table class="table table-sm">';
    
    // Headers
    html += '<thead><tr>';
    Object.keys(sample[0]).forEach(key => {
        html += `<th>${key}</th>`;
    });
    html += '</tr></thead><tbody>';
    
    // Data rows
    sample.forEach(row => {
        html += '<tr>';
        Object.values(row).forEach(value => {
            html += `<td>${value || '-'}</td>`;
        });
        html += '</tr>';
    });
    
    html += '</tbody></table></div>';
    previewDiv.innerHTML = html;
}

// Process data for analysis
function processData() {
    if (csvData.length === 0) {
        alert('Please upload a CSV file first');
        return;
    }
    
    const statusDiv = document.getElementById('upload-status');
    statusDiv.innerHTML = '<div class="alert alert-info"><i class="fas fa-cogs fa-spin"></i> Processing data...</div>';
    
    try {
        // Clean and process data
        processedData = {
            monthly: {},
            towers: {},
            categories: {},
            resolvers: {},
            regions: {},
            sla: []
        };
        
        csvData.forEach(row => {
            if (!row.month) return;
            
            const month = row.month.trim();
            const tower = row.tower_name?.trim() || 'Unknown';
            const bemUser = row.bem_user?.trim().toLowerCase() || 'unknown';
            const category = row.Category?.trim() || 'Unknown';
            const resolver = row.resolved_by_name?.trim() || 'Unknown';
            const region = row.Region?.trim() || 'Unknown';
            
            // Monthly data
            if (!processedData.monthly[month]) {
                processedData.monthly[month] = { total: 0, user: 0, osmosys: 0 };
            }
            processedData.monthly[month].total++;
            if (bemUser === 'user') processedData.monthly[month].user++;
            if (bemUser === 'osmosys') processedData.monthly[month].osmosys++;
            
            // Tower data
            if (!processedData.towers[tower]) {
                processedData.towers[tower] = { monthly: {}, total: 0, user: 0, osmosys: 0, categories: {}, resolvers: {} };
            }
            processedData.towers[tower].total++;
            if (bemUser === 'user') processedData.towers[tower].user++;
            if (bemUser === 'osmosys') processedData.towers[tower].osmosys++;
            
            if (!processedData.towers[tower].monthly[month]) {
                processedData.towers[tower].monthly[month] = { total: 0, user: 0, osmosys: 0 };
            }
            processedData.towers[tower].monthly[month].total++;
            if (bemUser === 'user') processedData.towers[tower].monthly[month].user++;
            if (bemUser === 'osmosys') processedData.towers[tower].monthly[month].osmosys++;
            
            // Categories per tower
            if (!processedData.towers[tower].categories[category]) {
                processedData.towers[tower].categories[category] = 0;
            }
            processedData.towers[tower].categories[category]++;
            
            // Resolvers per tower
            if (!processedData.towers[tower].resolvers[resolver]) {
                processedData.towers[tower].resolvers[resolver] = 0;
            }
            processedData.towers[tower].resolvers[resolver]++;
            
            // SLA calculation
            if (row.date_received && row.sn_opened_at) {
                const dateReceived = moment(row.date_received);
                const snOpened = moment(row.sn_opened_at);
                if (dateReceived.isValid() && snOpened.isValid()) {
                    const slaMins = Math.abs(dateReceived.diff(snOpened, 'minutes'));
                    processedData.sla.push({
                        tower: tower,
                        month: month,
                        sla: slaMins,
                        withinTarget: slaMins <= 240
                    });
                }
            }
        });
        
        statusDiv.innerHTML = '<div class="alert alert-success"><i class="fas fa-check"></i> Data processed successfully! You can now navigate to other pages.</div>';
        updateAllDashboards();
        
    } catch (error) {
        statusDiv.innerHTML = `<div class="alert alert-danger"><i class="fas fa-exclamation-triangle"></i> Processing Error: ${error.message}</div>`;
    }
}

// Initialize charts
function initializeCharts() {
    const chartOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: { position: 'top' }
        }
    };
    
    // Initialize all charts with empty data
    charts.monthlyTrend = new Chart(document.getElementById('monthly-trend-chart'), {
        type: 'line',
        data: { labels: [], datasets: [] },
        options: chartOptions
    });
    
    charts.stackedBar = new Chart(document.getElementById('stacked-bar-chart'), {
        type: 'bar',
        data: { labels: [], datasets: [] },
        options: { ...chartOptions, scales: { x: { stacked: true }, y: { stacked: true } } }
    });
    
    charts.forecast = new Chart(document.getElementById('forecast-chart'), {
        type: 'line',
        data: { labels: [], datasets: [] },
        options: chartOptions
    });
    
    charts.dailyDistribution = new Chart(document.getElementById('daily-distribution-chart'), {
        type: 'bar',
        data: { labels: [], datasets: [] },
        options: chartOptions
    });
    
    charts.towerMonthly = new Chart(document.getElementById('tower-monthly-trend'), {
        type: 'line',
        data: { labels: [], datasets: [] },
        options: chartOptions
    });
    
    charts.towerStacked = new Chart(document.getElementById('tower-stacked-bar'), {
        type: 'bar',
        data: { labels: [], datasets: [] },
        options: { ...chartOptions, scales: { x: { stacked: true }, y: { stacked: true } } }
    });
    
    charts.categoryTrend = new Chart(document.getElementById('category-trend-chart'), {
        type: 'line',
        data: { labels: [], datasets: [] },
        options: chartOptions
    });
    
    charts.resolverTrend = new Chart(document.getElementById('resolver-trend-chart'), {
        type: 'bar',
        data: { labels: [], datasets: [] },
        options: chartOptions
    });
    
    charts.slaDistribution = new Chart(document.getElementById('sla-distribution-chart'), {
        type: 'bar',
        data: { labels: [], datasets: [] },
        options: chartOptions
    });
    
    charts.slaTrend = new Chart(document.getElementById('sla-trend-chart'), {
        type: 'line',
        data: { labels: [], datasets: [] },
        options: chartOptions
    });
}

// Update all dashboards
function updateAllDashboards() {
    updateOperationsSummary();
    updateHeatmap();
    updateRosterAnalysis();
    updateTowerSelect();
    updateSLASummary();
}

// Update Operations Summary (Page 2)
function updateOperationsSummary() {
    const rawMonths = Object.keys(processedData.monthly);
    const months = sortMonths(rawMonths);
    const totalIncidents = Object.values(processedData.monthly).reduce((sum, month) => sum + month.total, 0);
    const avgIncidents = Math.round(totalIncidents / months.length);
    
    let totalUser = 0, totalOsmosys = 0;
    Object.values(processedData.monthly).forEach(month => {
        totalUser += month.user;
        totalOsmosys += month.osmosys;
    });
    
    const avgUserPct = Math.round((totalUser / totalIncidents) * 100);
    const avgOsmosysPct = Math.round((totalOsmosys / totalIncidents) * 100);
    
    // Update summary cards
    document.getElementById('avg-incidents').textContent = avgIncidents;
    document.getElementById('avg-user-pct').textContent = avgUserPct + '%';
    document.getElementById('avg-osmosys-pct').textContent = avgOsmosysPct + '%';
    document.getElementById('total-incidents').textContent = totalIncidents;
    
    // Current month synopsis with formatted names
    const firstMonth = formatMonth(months[0]);
    const lastMonth = formatMonth(months[months.length - 1]);
    const synopsis = `Current analysis period: ${firstMonth} to ${lastMonth}. 
        Total ${totalIncidents} incidents processed across ${Object.keys(processedData.towers).length} towers.`;
    document.getElementById('current-month-synopsis').innerHTML = 
        `<strong>Synopsis:</strong> ${synopsis}`;
    
    // Update monthly trend chart with formatted labels
    const formattedMonthLabels = months.map(month => formatMonth(month));
    const monthlyData = months.map(month => processedData.monthly[month].total);
    charts.monthlyTrend.data = {
        labels: formattedMonthLabels,
        datasets: [{
            label: 'Total Incidents',
            data: monthlyData,
            borderColor: '#007bff',
            backgroundColor: 'rgba(0, 123, 255, 0.1)',
            fill: true
        }]
    };
    charts.monthlyTrend.update();
    
    // Update stacked bar chart with formatted labels
    const userData = months.map(month => processedData.monthly[month].user);
    const osmosysData = months.map(month => processedData.monthly[month].osmosys);
    
    charts.stackedBar.data = {
        labels: formattedMonthLabels,
        datasets: [
            {
                label: 'User',
                data: userData,
                backgroundColor: '#28a745'
            },
            {
                label: 'Osmosys',
                data: osmosysData,
                backgroundColor: '#ffc107'
            }
        ]
    };
    charts.stackedBar.update();
}

// Placeholder functions for other dashboard updates
function updateHeatmap() {
    console.log('Heatmap update placeholder');
}

function updateRosterAnalysis() {
    console.log('Roster analysis placeholder');
}

function updateTowerSelect() {
    console.log('Tower select placeholder');
}

function updateSLASummary() {
    console.log('SLA summary placeholder');
}
