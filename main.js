import { createClient } from '@supabase/supabase-js';

// --- Supabase Setup ---
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
let supabase = null;
let isConnected = false;

if (supabaseUrl && supabaseUrl !== 'https://your-project-id.supabase.co') {
  supabase = createClient(supabaseUrl, supabaseKey);
  isConnected = true;
}

// --- State Management ---
let currentView = 'dashboard';
let beansCatalog = [];
let financeData = [];

// Fallback data if DB not connected or empty
const dummyBeans = [
  { id: 1, name: 'Sumatra Mandheling', category: 'Arabica', price: 120000, stock: 15, photo: 'https://images.unsplash.com/photo-1559525839-b184a4d698c7?w=200&h=200&fit=crop' },
  { id: 2, name: 'Robusta Local', category: 'Robusta', price: 85000, stock: 120, photo: 'https://images.unsplash.com/photo-1587734195503-904fca47ebbb?w=200&h=200&fit=crop' },
  { id: 3, name: 'Dopy House Blend', category: 'Blend', price: 150000, stock: 5, photo: 'https://images.unsplash.com/photo-1611162458324-aae1eb4129a4?w=200&h=200&fit=crop' }
];

const dummyFinance = [
  { id: 1, date: '2023-10-01', refId: 'TRX-101', desc: 'Daily Store Sales', category: 'Income', amount: 1500000 },
  { id: 2, date: '2023-10-02', refId: 'TRX-102', desc: 'Bean Supplier Payment', category: 'Expense', amount: -5000000 },
  { id: 3, date: '2023-10-03', refId: 'TRX-103', desc: 'Daily Store Sales', category: 'Income', amount: 2100000 },
  { id: 4, date: '2023-10-04', refId: 'TRX-104', desc: 'VIP Memberships', category: 'Income', amount: 800000 }
];

let salesChartInst = null;

// --- Initialization ---
document.addEventListener('DOMContentLoaded', async () => {
  initNavigation();
  initChart();
  await loadData();
});

async function loadData() {
  if (isConnected) {
    try {
      const { data: beans, error: errBeans } = await supabase.from('beans_catalog').select('*').order('id', { ascending: true });
      if (!errBeans && beans) beansCatalog = beans;
      
      const { data: finance, error: errFinance } = await supabase.from('finance_data').select('*').order('date', { ascending: false });
      if (!errFinance && finance) financeData = finance;
    } catch(e) {
      console.error("DB Fetch Error", e);
    }
  }

  // Use dummy data if tables are completely empty or no connection
  if (beansCatalog.length === 0) beansCatalog = [...dummyBeans];
  if (financeData.length === 0) financeData = [...dummyFinance];

  renderCatalog();
  renderFinance();
}

// --- Navigation ---
function initNavigation() {
  const navItems = document.querySelectorAll('.nav-links li');
  const sections = document.querySelectorAll('.view-section');

  navItems.forEach(item => {
    item.addEventListener('click', () => {
      navItems.forEach(n => n.classList.remove('active'));
      item.classList.add('active');
      
      const view = item.getAttribute('data-view');
      sections.forEach(s => s.classList.remove('active'));
      document.getElementById(view).classList.add('active');
      
      if(view === 'dashboard') {
        // Redraw chart to fix size issues when hidden
        salesChartInst.resize();
      }
    });
  });
}

// --- Dashboard Charts ---
window.updateChart = (period) => {
  // Update active button
  document.querySelectorAll('.chart-controls button').forEach(b => b.classList.remove('active'));
  event.target.classList.add('active');

  const dataMap = {
    day: [12, 19, 15, 25, 22, 30, 28],
    week: [150, 230, 180, 290, 310, 250, 400],
    month: [1200, 1900, 1500, 2500, 2200, 3000, 2800]
  };
  const labelsMap = {
    day: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    week: ['Week 1', 'Week 2', 'Week 3', 'Week 4'],
    month: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul']
  };

  const newData = dataMap[period] || dataMap.day;
  const newLabels = labelsMap[period] || labelsMap.day;

  salesChartInst.data.labels = newLabels;
  salesChartInst.data.datasets[0].data = newData;
  salesChartInst.update();
};

function initChart() {
  const ctx = document.getElementById('salesChart').getContext('2d');
  
  // Custom gradient for the line
  const gradient = ctx.createLinearGradient(0, 0, 0, 400);
  gradient.addColorStop(0, 'rgba(201, 147, 59, 0.6)');
  gradient.addColorStop(1, 'rgba(201, 147, 59, 0.0)');

  salesChartInst = new Chart(ctx, {
    type: 'line',
    data: {
      labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
      datasets: [{
        label: 'Sales Revenue (Rp 000)',
        data: [12, 19, 15, 25, 22, 30, 28],
        borderColor: '#c9933b',
        backgroundColor: gradient,
        borderWidth: 3,
        fill: true,
        tension: 0.4,
        pointBackgroundColor: '#0f0c08',
        pointBorderColor: '#c9933b',
        pointBorderWidth: 2,
        pointRadius: 4,
        pointHoverRadius: 6
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false }
      },
      scales: {
        y: {
          beginAtZero: true,
          grid: { color: 'rgba(255,255,255,0.05)' },
          ticks: { color: '#a89f91' }
        },
        x: {
          grid: { display: false },
          ticks: { color: '#a89f91' }
        }
      }
    }
  });
}

// --- Catalog Management ---
function renderCatalog() {
  const tbody = document.getElementById('catalogTableBody');
  tbody.innerHTML = '';
  
  beansCatalog.forEach((bean, index) => {
    let statusClass = 'status-in-stock';
    let statusText = 'In Stock';
    if(bean.stock <= 0) { statusClass = 'status-out-stock'; statusText = 'Out of Stock'; }
    else if(bean.stock < 20) { statusClass = 'status-low-stock'; statusText = 'Low Stock'; }

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><img src="${bean.photo}" class="bean-img" alt="${bean.name}"></td>
      <td><strong>${bean.name}</strong></td>
      <td>${bean.category}</td>
      <td>Rp ${bean.price.toLocaleString()}</td>
      <td>${bean.stock}</td>
      <td><span class="status-badge ${statusClass}">${statusText}</span></td>
      <td class="action-btns">
        <button onclick="editBean(${index})" title="Edit"><i class="fas fa-edit"></i></button>
        <button onclick="deleteBean(${index})" title="Delete"><i class="fas fa-trash-alt"></i></button>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

window.openAddMenuModal = () => {
  document.getElementById('beanForm').reset();
  document.getElementById('beanId').value = '';
  document.getElementById('addMenuModal').classList.add('active');
};

window.closeModal = (id) => {
  document.getElementById(id).classList.remove('active');
};

window.handleBeanSubmit = async (e) => {
  e.preventDefault();
  const idValue = document.getElementById('beanId').value;
  
  const beanData = {
    name: document.getElementById('beanName').value,
    category: document.getElementById('beanCategory').value,
    price: parseInt(document.getElementById('beanPrice').value),
    stock: parseInt(document.getElementById('beanStock').value),
    photo: document.getElementById('beanPhoto').value
  };

  if(idValue === '') {
    // INSERT
    if(isConnected) {
      const { data, error } = await supabase.from('beans_catalog').insert([beanData]).select();
      if(data) beansCatalog.push(data[0]);
    } else {
      beanData.id = Date.now();
      beansCatalog.push(beanData);
    }
  } else {
    // UPDATE
    const intId = parseInt(idValue);
    if(isConnected) {
      await supabase.from('beans_catalog').update(beanData).eq('id', intId);
      const idx = beansCatalog.findIndex(b => b.id === intId);
      beansCatalog[idx] = { ...beansCatalog[idx], ...beanData };
    } else {
      beanData.id = intId;
      const idx = beansCatalog.findIndex(b => b.id === intId);
      beansCatalog[idx] = beanData;
    }
  }

  renderCatalog();
  closeModal('addMenuModal');
};

window.editBean = (index) => {
  const bean = beansCatalog[index];
  document.getElementById('beanId').value = bean.id;
  document.getElementById('beanName').value = bean.name;
  document.getElementById('beanCategory').value = bean.category;
  document.getElementById('beanPrice').value = bean.price;
  document.getElementById('beanStock').value = bean.stock;
  document.getElementById('beanPhoto').value = bean.photo;
  document.getElementById('addMenuModal').classList.add('active');
};

window.deleteBean = async (index) => {
  if(confirm('Are you sure you want to delete this bean?')) {
    const beanId = beansCatalog[index].id;
    if(isConnected) {
      await supabase.from('beans_catalog').delete().eq('id', beanId);
    }
    beansCatalog.splice(index, 1);
    renderCatalog();
  }
};

// --- Financial Reports ---
function renderFinance() {
  const tbody = document.getElementById('financeTableBody');
  tbody.innerHTML = '';
  
  financeData.forEach(tx => {
    const amountClass = tx.amount >= 0 ? 'text-green' : 'text-red';
    const amountStr = tx.amount >= 0 ? `+ Rp ${tx.amount.toLocaleString()}` : `- Rp ${Math.abs(tx.amount).toLocaleString()}`;
    
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${tx.date}</td>
      <td>${tx.refId}</td>
      <td>${tx.desc}</td>
      <td>${tx.category}</td>
      <td class="${amountClass}"><strong>${amountStr}</strong></td>
    `;
    tbody.appendChild(tr);
  });
}

window.exportToExcel = () => {
  // Create worksheet
  const ws = XLSX.utils.json_to_sheet(financeData);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Financial_Report");
  
  // Download file
  XLSX.writeFile(wb, "Dopy_Coffee_Finance.xlsx");
};

// --- Chatbot Logic ---
window.toggleChatbot = () => {
  document.getElementById('chatbotWindow').classList.toggle('active');
};

window.sendMessage = () => {
  const input = document.getElementById('chatInput');
  const msg = input.value.trim();
  if(!msg) return;

  const messagesDiv = document.getElementById('chatbotMessages');
  
  // User message
  const userEl = document.createElement('div');
  userEl.className = 'message user';
  userEl.innerText = msg;
  messagesDiv.appendChild(userEl);
  
  input.value = '';
  messagesDiv.scrollTop = messagesDiv.scrollHeight;

  // Fake AI typing and response
  setTimeout(() => {
    const aiEl = document.createElement('div');
    aiEl.className = 'message ai';
    
    // Simple heuristic rule logic for mock AI
    let responseText = "I analyze our data dynamically. For better results, ask me about 'low stock', 'best sellers', or 'finance'.";
    if(msg.toLowerCase().includes('stock')) {
      responseText = "Currently, 'Dopy House Blend' is critically low! I suggest restocking immediately.";
    } else if(msg.toLowerCase().includes('best')) {
      responseText = "'Sumatra Mandheling' is our top seller this month, contributing to 35% of total bean revenue.";
    }

    aiEl.innerHTML = `<p>${responseText}</p>`;
    messagesDiv.appendChild(aiEl);
    messagesDiv.scrollTop = messagesDiv.scrollHeight;
  }, 1000);
};

// Handle enter key in chat
document.getElementById('chatInput').addEventListener('keypress', function(e) {
  if (e.key === 'Enter') {
    window.sendMessage();
  }
});

// AI Action Helpers
window.autoUpdateStock = async (name, amount) => {
  const beanIndex = beansCatalog.findIndex(b => b.name === name);
  if(beanIndex !== -1) {
    const bean = beansCatalog[beanIndex];
    const newStock = bean.stock + amount;
    
    if(isConnected) {
      await supabase.from('beans_catalog').update({ stock: newStock }).eq('id', bean.id);
    }
    beansCatalog[beanIndex].stock = newStock;
    renderCatalog();
    alert(`Successfully added ${amount} stock to ${name}.`);
  }
};

window.createDiscount = (name, percent) => {
  alert(`Applied ${percent}% discount marketing campaign to ${name} on the user app!`);
};
