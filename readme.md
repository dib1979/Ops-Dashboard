# Ops360: Incident Trends & Agent Efficiency Dashboard

A comprehensive web-based dashboard for analyzing incident management data with 6 specialized pages for operations insights.

## Features

### Page 1: Data Upload
- CSV file upload with validation
- Data field definitions and descriptions
- Real-time data preview
- Support for the following fields:
  - `month` - Incident occurrence month
  - `Region` - Geographical region
  - `tower_name` - Service tower handling the incident
  - `sn_priority` - ServiceNow priority level
  - `resolved_by_name` - Name of the resolver
  - `bem_user` - Business entity (osmosys or USER)
  - `Category` - Incident category classification
  - `date_received` - Date when incident was received
  - `sn_opened_at` - ServiceNow ticket creation timestamp

### Page 2: Operations Summary
- Current month synopsis
- Key metrics: Average incidents per month, User/Osmosys percentages
- Monthly incident trend line chart
- Stacked bar graph for User vs Osmosys monthly trends

### Page 3: Resource Availability Heatmap
- Interactive incident volume heatmap (Day vs Hour)
- Visual intensity indicators for peak/low periods
- Weekly resource allocation recommendations
- 6-month incident forecast with trend analysis

### Page 4: Roster Analysis
- Resource utilization patterns based on 5877 incidents over 6 months
- Unique resource count and FTE recommendations
- Daily incident distribution analysis
- Optimal staffing pattern suggestions (5-day work week)

### Page 5: Tower Wise Analysis
- Dropdown selection for individual tower analysis
- Monthly incident trends per tower
- User vs Osmosys stacked bar charts
- Interactive category filters with trend visualization
- Resolver performance analysis with selectable filters

### Page 6: SLA Summary
- SLA calculation: `date_received - sn_opened_at` in minutes
- Target SLA: 240 minutes with 90% achievement goal
- SLA distribution histogram
- Monthly SLA trend analysis
- Tower-wise SLA performance table with status indicators

## Technical Stack

- **Frontend**: HTML5, CSS3, JavaScript (ES6+)
- **Charts**: Chart.js for data visualization
- **CSV Processing**: Papa Parse library
- **Date Handling**: Moment.js
- **Styling**: Bootstrap 5 + Custom CSS
- **Icons**: Font Awesome

## Setup Instructions

1. **Clone or Download**: Place all files in a single directory

### 👥 Team Roster Manager (team-roster.html)
- **Automated shift scheduling**
- **CSV-based team member import**
- **Morning (8AM-5PM) & Afternoon (12PM-9PM) shifts**
- **Weekly off pattern management**
- **Leave request handling**

## 💻 System Requirements

### Minimum Requirements:
- **Windows 7/8/10/11**
- **Any modern web browser** (Chrome, Edge, Firefox, Safari)
- **No internet connection required** (runs locally)

### Recommended:
- **Python 3.x** (for optimal server performance)
- **4GB RAM**
- **1GB free disk space**

## 🚀 Deployment Instructions

### For End Users:
1. Copy entire `Ops_Dashboard` folder to any location
2. Double-click `Launch_Ops360_Dashboard.bat`
3. That's it! Everything runs locally.

### For IT Deployment:
1. Copy folder to shared network location
2. Create desktop shortcuts to `Launch_Ops360_Dashboard.bat`
3. Users can run from any computer on the network

## 🔧 Troubleshooting

### If launcher doesn't work:
1. **Right-click** → "Run as Administrator"
2. Check Windows firewall settings
3. Try `Ops360_Dashboard.html` as alternative

### If dashboards don't load:
1. Ensure all files are in same folder
2. Check browser popup blocker settings
3. Try different web browser

### File Upload Issues:
1. Ensure CSV files are properly formatted
2. Check file size (max 50MB)
3. Use drag & drop instead of file picker

## 📋 CSV Data Format

Your Analysis.csv should contain these columns:
- `resolved_by_name` - Resolver/Agent name
- `tower_name` - Tower/Department name
- `month` - Month in format (Jan-25, Feb-25, etc.)
- `Time` - Actual hours worked (decimal format)
- `incident_id` - Unique incident identifier

## 🎨 Customization

All dashboards support:
- **Custom color themes**
- **Flexible data filtering**
- **Responsive design** (mobile-friendly)
- **Print-friendly layouts**

## 📊 Generated Reports

### PowerPoint Dashboard Includes:
1. **Executive Summary** - Key metrics overview
2. **Incident Analysis** - Detailed breakdowns
3. **Performance Trends** - Historical analysis
4. **Resource Utilization** - Team efficiency metrics
5. **SLA Compliance** - Service level tracking
6. **Recommendations** - Data-driven insights

## 🔒 Privacy & Security

- **100% Local Processing** - No data leaves your computer
- **No Internet Required** - Fully offline capable
- **No External Dependencies** - Self-contained application
- **CSV Data Protection** - Files processed locally only

## 📞 Support

For technical support or feature requests:
- Check this README for common solutions
- Verify all files are present and unmodified
- Test with sample CSV data first

## 🆕 Version History

### v2.0 (Current)
- ✅ Portable single-click deployment
- ✅ Enhanced productivity analytics with 140h target
- ✅ Glassmorphism UI design
- ✅ Improved drag & drop file handling
- ✅ Team roster management system
- ✅ Comprehensive error handling

---

**🎯 Ready to go! Just double-click `Launch_Ops360_Dashboard.bat` to get started!**

*Ops360 Dashboard Suite - Professional Operations Analytics Made Simple*

## Usage Guide

1. **Upload Data** (Page 1):
   - Click "Choose File" and select your CSV file
   - Review the data preview
   - Click "Process Data" to analyze

2. **Navigate Pages**:
   - Use the top navigation bar to switch between pages
   - Each page updates automatically after data processing

3. **Interactive Features**:
   - **Heatmap**: Hover over cells for detailed incident counts
   - **Tower Analysis**: Select towers from dropdown to view specific insights
   - **Category/Resolver Filters**: Toggle checkboxes to customize chart views
   - **SLA Table**: View performance by tower with color-coded status

## Data Requirements

Your CSV file should contain the following columns:
- `month` (required)
- `Region`
- `tower_name`
- `sn_priority`
- `resolved_by_name`
- `bem_user` (values: "osmosys" or "user")
- `Category`
- `date_received` (format: YYYY-MM-DD HH:MM:SS)
- `sn_opened_at` (format: YYYY-MM-DD HH:MM:SS)

## Sample Data

Use the included `sample_data.csv` to test the dashboard functionality. It contains 30 sample incidents across 6 months with realistic data patterns.

## Browser Compatibility

- Chrome 80+
- Firefox 75+
- Safari 13+
- Edge 80+

## Key Calculations

- **SLA**: Time difference between `date_received` and `sn_opened_at` in minutes
- **Achievement %**: Percentage of incidents meeting 30-minute SLA target
- **FTE Recommendation**: Based on incident volume and 5-day work week
- **Resource Allocation**: Peak hour analysis for optimal staffing

## Customization

The dashboard is fully customizable:
- Modify colors in `styles.css`
- Adjust chart configurations in `dashboard.js`
- Add new analysis pages by extending the navigation system
- Customize SLA targets and achievement thresholds

## Support

For issues or questions:
1. Check browser console for JavaScript errors
2. Verify CSV file format matches requirements
3. Ensure all required files are present
4. Test with sample data first

## Future Enhancements

- Export functionality for charts and reports
- Real-time data refresh capabilities
- Advanced filtering and drill-down options
- Integration with ServiceNow APIs
- Custom dashboard builder
