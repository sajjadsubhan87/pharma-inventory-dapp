import { useEffect, useMemo, useState } from "react";
import { ethers } from "ethers";
import "./App.css";

const contractAddress = "0x5FC8d32690cc91D4c39d9d3abcBD16989F875707";

const contractABI = [
  "function owner() view returns (address)",
  "function addMedicine(string,string,string,uint256,uint256,string)",
  "function updateStock(uint256,uint256)",
  "function updateMedicine(uint256,string,string,string,uint256,uint256,string)",
  "function markAsExpired(uint256)",
  "function getAllMedicines() view returns (tuple(uint256 id,string name,string batchNumber,string manufacturer,uint256 price,uint256 quantity,string expiryDate,bool isExpired)[])"
];

function App() {
  const [page, setPage] = useState("dashboard");
  const [account, setAccount] = useState("");
  const [contract, setContract] = useState(null);
  const [medicines, setMedicines] = useState([]);
  const [searchId, setSearchId] = useState("");
  const [searchedMedicine, setSearchedMedicine] = useState(null);
  const [statusMessage, setStatusMessage] = useState("");
  const [statusType, setStatusType] = useState("");
  const [ownerAddress, setOwnerAddress] = useState("");
  const [isOwner, setIsOwner] = useState(false);
  const [activeFilter, setActiveFilter] = useState("all");
  const [sortBy, setSortBy] = useState("newest");
  const [historyItems, setHistoryItems] = useState([]);
  const [loadingAction, setLoadingAction] = useState("");

  const [formData, setFormData] = useState({
    name: "",
    batchNumber: "",
    manufacturer: "",
    price: "",
    quantity: "",
    expiryDate: ""
  });

  const [stockData, setStockData] = useState({
    id: "",
    quantity: ""
  });

  const [editData, setEditData] = useState({
    id: "",
    name: "",
    batchNumber: "",
    manufacturer: "",
    price: "",
    quantity: "",
    expiryDate: ""
  });

  const showMessage = (message, type) => {
    setStatusMessage(message);
    setStatusType(type);
  };

  const addHistoryItem = (text) => {
    const now = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit"
    });

    setHistoryItems((prev) => [{ text, time: now }, ...prev.slice(0, 9)]);
  };

  useEffect(() => {
    const savedHistory = localStorage.getItem("pharma-history");
    if (savedHistory) {
      try {
        setHistoryItems(JSON.parse(savedHistory));
      } catch (error) {
        console.error("Failed to parse saved history:", error);
      }
    }
  }, []);

  useEffect(() => {
    localStorage.setItem("pharma-history", JSON.stringify(historyItems));
  }, [historyItems]);

  useEffect(() => {
    if (!statusMessage || statusType === "pending") return;

    const timer = setTimeout(() => {
      setStatusMessage("");
      setStatusType("");
    }, 3500);

    return () => clearTimeout(timer);
  }, [statusMessage, statusType]);

  const validateMedicineData = (data, isEdit = false) => {
    if (isEdit && !data.id.trim()) {
      showMessage("Medicine ID is required.", "error");
      return false;
    }

    if (
      !data.name.trim() ||
      !data.batchNumber.trim() ||
      !data.manufacturer.trim() ||
      !data.expiryDate.trim()
    ) {
      showMessage("Please fill in all fields.", "error");
      return false;
    }

    if (Number(data.price) <= 0) {
      showMessage("Price must be greater than 0.", "error");
      return false;
    }

    if (Number(data.quantity) < 0) {
      showMessage("Quantity cannot be negative.", "error");
      return false;
    }

    return true;
  };

  const checkDuplicateBatch = (batchNumber, currentId = "") => {
    return medicines.some(
      (medicine) =>
        medicine.batchNumber.toLowerCase() === batchNumber.toLowerCase() &&
        medicine.id.toString() !== currentId
    );
  };

  const connectWallet = async () => {
    if (!window.ethereum) {
      alert("MetaMask is not installed");
      return;
    }

    try {
      setLoadingAction("connect");
      const accounts = await window.ethereum.request({
        method: "eth_requestAccounts"
      });

      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const pharmaContract = new ethers.Contract(contractAddress, contractABI, signer);

      const connectedAccount = accounts[0];
      const contractOwner = await pharmaContract.owner();

      setAccount(connectedAccount);
      setContract(pharmaContract);
      setOwnerAddress(contractOwner);
      setIsOwner(connectedAccount.toLowerCase() === contractOwner.toLowerCase());
      showMessage("Wallet connected successfully.", "success");
      addHistoryItem("Wallet connected");
    } catch (error) {
      console.error("Wallet connection failed:", error);
      showMessage("Wallet connection failed.", "error");
    } finally {
      setLoadingAction("");
    }
  };

  const loadMedicines = async (currentContract) => {
    if (!currentContract) return;

    try {
      const data = await currentContract.getAllMedicines();
      setMedicines(data);
    } catch (error) {
      console.error("Failed to load medicines:", error);
    }
  };

  const handleFormChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleStockChange = (e) => {
    setStockData({
      ...stockData,
      [e.target.name]: e.target.value
    });
  };

  const handleEditChange = (e) => {
    setEditData({
      ...editData,
      [e.target.name]: e.target.value
    });
  };

  const loadMedicineIntoEdit = (medicineFromTable = null) => {
    const found = medicineFromTable
      ? medicineFromTable
      : medicines.find((medicine) => medicine.id.toString() === editData.id);

    if (!found) {
      showMessage("Medicine ID not found for editing.", "error");
      return;
    }

    setEditData({
      id: found.id.toString(),
      name: found.name,
      batchNumber: found.batchNumber,
      manufacturer: found.manufacturer,
      price: found.price.toString(),
      quantity: found.quantity.toString(),
      expiryDate: found.expiryDate
    });

    setPage("manage");
    showMessage(`Medicine ID ${found.id.toString()} loaded into edit form.`, "success");
  };

  const addMedicine = async (e) => {
    e.preventDefault();
    if (!contract || !isOwner) return;
    if (!validateMedicineData(formData)) return;

    if (checkDuplicateBatch(formData.batchNumber)) {
      showMessage("Batch number already exists. Use a unique batch number.", "error");
      return;
    }

    try {
      setLoadingAction("add");
      showMessage("Transaction pending: adding medicine...", "pending");

      const tx = await contract.addMedicine(
        formData.name,
        formData.batchNumber,
        formData.manufacturer,
        Number(formData.price),
        Number(formData.quantity),
        formData.expiryDate
      );

      await tx.wait();

      const addedName = formData.name;

      setFormData({
        name: "",
        batchNumber: "",
        manufacturer: "",
        price: "",
        quantity: "",
        expiryDate: ""
      });

      await loadMedicines(contract);
      showMessage("Medicine added successfully.", "success");
      addHistoryItem(`Added medicine: ${addedName}`);
    } catch (error) {
      console.error("Failed to add medicine:", error);
      showMessage("Failed to add medicine.", "error");
    } finally {
      setLoadingAction("");
    }
  };

  const updateStock = async (e) => {
    e.preventDefault();
    if (!contract || !isOwner) return;

    if (!stockData.id.trim() || stockData.quantity === "") {
      showMessage("Please enter medicine ID and quantity.", "error");
      return;
    }

    if (Number(stockData.quantity) < 0) {
      showMessage("Quantity cannot be negative.", "error");
      return;
    }

    try {
      setLoadingAction("stock");
      showMessage("Transaction pending: updating stock...", "pending");

      const tx = await contract.updateStock(
        Number(stockData.id),
        Number(stockData.quantity)
      );

      await tx.wait();

      const updatedId = stockData.id;
      const updatedQty = stockData.quantity;

      setStockData({
        id: "",
        quantity: ""
      });

      await loadMedicines(contract);
      showMessage("Stock updated successfully.", "success");
      addHistoryItem(`Updated stock for ID ${updatedId} to ${updatedQty}`);
    } catch (error) {
      console.error("Failed to update stock:", error);
      showMessage("Failed to update stock.", "error");
    } finally {
      setLoadingAction("");
    }
  };

  const updateMedicine = async (e) => {
    e.preventDefault();
    if (!contract || !isOwner) return;
    if (!validateMedicineData(editData, true)) return;

    if (checkDuplicateBatch(editData.batchNumber, editData.id)) {
      showMessage("Batch number already exists. Use a unique batch number.", "error");
      return;
    }

    try {
      setLoadingAction("edit");
      showMessage("Transaction pending: updating medicine...", "pending");

      const tx = await contract.updateMedicine(
        Number(editData.id),
        editData.name,
        editData.batchNumber,
        editData.manufacturer,
        Number(editData.price),
        Number(editData.quantity),
        editData.expiryDate
      );

      await tx.wait();

      await loadMedicines(contract);
      showMessage("Medicine updated successfully.", "success");
      addHistoryItem(`Edited medicine ID ${editData.id}`);
    } catch (error) {
      console.error("Failed to update medicine:", error);
      showMessage("Failed to update medicine.", "error");
    } finally {
      setLoadingAction("");
    }
  };

  const markExpired = async (id) => {
    if (!contract || !isOwner) return;

    try {
      setLoadingAction(`expire-${id}`);
      showMessage("Transaction pending: marking medicine as expired...", "pending");

      const tx = await contract.markAsExpired(Number(id));
      await tx.wait();

      await loadMedicines(contract);
      showMessage("Medicine marked as expired.", "success");
      addHistoryItem(`Marked medicine ID ${id} as expired`);
    } catch (error) {
      console.error("Failed to mark expired:", error);
      showMessage("Failed to mark medicine as expired.", "error");
    } finally {
      setLoadingAction("");
    }
  };

  const quickAddStock = async (id, currentQty) => {
    if (!contract || !isOwner) return;

    try {
      setLoadingAction(`plus-${id}`);
      showMessage("Transaction pending: adding +10 stock...", "pending");

      const newQuantity = Number(currentQty) + 10;
      const tx = await contract.updateStock(Number(id), newQuantity);
      await tx.wait();

      await loadMedicines(contract);
      showMessage("Stock increased by 10.", "success");
      addHistoryItem(`Added +10 stock to medicine ID ${id}`);
    } catch (error) {
      console.error("Failed to add quick stock:", error);
      showMessage("Failed to add +10 stock.", "error");
    } finally {
      setLoadingAction("");
    }
  };

  const searchMedicineById = () => {
    const term = searchId.trim().toLowerCase();

    if (!term) {
      showMessage("Enter a medicine ID or name.", "error");
      return;
    }

    const found = medicines.find(
      (medicine) =>
        medicine.id.toString() === term ||
        medicine.name.toLowerCase().includes(term)
    );

    setSearchedMedicine(found || null);

    if (found) {
      addHistoryItem(`Searched: ${searchId}`);
      showMessage("Medicine found.", "success");
    } else {
      showMessage("No medicine found for that search.", "error");
    }
  };

  const clearHistory = () => {
    setHistoryItems([]);
    localStorage.removeItem("pharma-history");
    showMessage("Recent activity cleared.", "success");
  };

  const exportToCSV = () => {
    if (medicines.length === 0) {
      showMessage("No inventory data to export.", "error");
      return;
    }

    const rows = [
      ["ID", "Name", "Batch", "Manufacturer", "Price", "Quantity", "Expiry Date", "Status"],
      ...medicines.map((medicine) => [
        medicine.id.toString(),
        medicine.name,
        medicine.batchNumber,
        medicine.manufacturer,
        medicine.price.toString(),
        medicine.quantity.toString(),
        medicine.expiryDate,
        medicine.isExpired
          ? "Expired"
          : Number(medicine.quantity) < 20
            ? "Low Stock"
            : "In Stock"
      ])
    ];

    const csvContent = rows
      .map((row) => row.map((item) => `"${item}"`).join(","))
      .join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", "medicine_inventory.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    addHistoryItem("Exported inventory to CSV");
    showMessage("CSV exported successfully.", "success");
  };

  useEffect(() => {
    if (contract) {
      loadMedicines(contract);
    }
  }, [contract]);

  const today = new Date();

  const getDaysUntilExpiry = (expiryDate) => {
    const expiry = new Date(expiryDate);
    const diffTime = expiry - today;
    return diffTime / (1000 * 60 * 60 * 24);
  };

  const isExpiringSoon = (medicine) => {
    const daysLeft = getDaysUntilExpiry(medicine.expiryDate);
    return !medicine.isExpired && daysLeft > 0 && daysLeft <= 30;
  };

  const totalMedicines = medicines.length;
  const expiredMedicines = medicines.filter((medicine) => medicine.isExpired).length;
  const lowStockMedicines = medicines.filter(
    (medicine) => !medicine.isExpired && Number(medicine.quantity) < 20
  ).length;
  const activeMedicines = medicines.filter(
    (medicine) => !medicine.isExpired
  ).length;
  const expiringSoonMedicines = medicines.filter((medicine) => isExpiringSoon(medicine)).length;

  const filteredMedicines = useMemo(() => {
    let result = [...medicines];

    if (activeFilter === "active") {
      result = result.filter(
        (medicine) => !medicine.isExpired && Number(medicine.quantity) >= 20
      );
    } else if (activeFilter === "low") {
      result = result.filter(
        (medicine) => !medicine.isExpired && Number(medicine.quantity) < 20
      );
    } else if (activeFilter === "expired") {
      result = result.filter((medicine) => medicine.isExpired);
    }

    if (sortBy === "quantity-desc") {
      result.sort((a, b) => Number(b.quantity) - Number(a.quantity));
    } else if (sortBy === "quantity-asc") {
      result.sort((a, b) => Number(a.quantity) - Number(b.quantity));
    } else if (sortBy === "expiry") {
      result.sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
    } else {
      result.sort((a, b) => Number(b.id) - Number(a.id));
    }

    return result;
  }, [medicines, activeFilter, sortBy]);

  const renderDashboardPage = () => (
    <>
      <section className="hero-card">
        <div className="hero-left">
          <p className="hero-tag">Blockchain-powered medicine control</p>
          <h2 className="hero-title">Inventory Dashboard</h2>
          <p className="hero-text">
            A decentralized dashboard for monitoring medicine stock, identifying low-stock items,
            tracking expired products, and managing pharmacy records through Ethereum smart contracts.
          </p>

          <div className="hero-actions">
            <button className="primary-hero-btn" onClick={() => setPage("manage")}>
              Manage Medicines
            </button>
            <button className="secondary-hero-btn" onClick={() => setPage("inventory")}>
              View Inventory
            </button>
          </div>
        </div>

        <div className="hero-right">
          <div className="hero-summary-card">
            <h3>System Snapshot</h3>
            <div className="summary-row">
              <span>Total Medicines</span>
              <strong>{totalMedicines}</strong>
            </div>
            <div className="summary-row">
              <span>Active Records</span>
              <strong>{activeMedicines}</strong>
            </div>
            <div className="summary-row">
              <span>Low Stock Items</span>
              <strong>{lowStockMedicines}</strong>
            </div>
            <div className="summary-row">
              <span>Expiring Soon</span>
              <strong>{expiringSoonMedicines}</strong>
            </div>
            <div className="summary-row">
              <span>Expired Items</span>
              <strong>{expiredMedicines}</strong>
            </div>
          </div>
        </div>
      </section>

      {lowStockMedicines > 0 && (
        <div className="alert-strip upgraded-alert">
          <span className="alert-dot"></span>
          <span>
            {lowStockMedicines} medicine{lowStockMedicines > 1 ? "s are" : " is"} currently low on stock and may require attention.
          </span>
        </div>
      )}

      {expiringSoonMedicines > 0 && (
        <div className="alert-strip soon-alert">
          <span className="alert-dot soon-dot"></span>
          <span>
            {expiringSoonMedicines} medicine{expiringSoonMedicines > 1 ? "s are" : " is"} expiring within 30 days.
          </span>
        </div>
      )}

      <section className="stats-row upgraded-stats five-stats">
        <div className="stat-card featured-stat">
          <span>Total Records</span>
          <strong>{totalMedicines}</strong>
        </div>
        <div className="stat-card">
          <span>Currently Active</span>
          <strong>{activeMedicines}</strong>
        </div>
        <div className="stat-card warning-stat">
          <span>Low Stock</span>
          <strong>{lowStockMedicines}</strong>
        </div>
        <div className="stat-card soon-stat">
          <span>Expiring Soon</span>
          <strong>{expiringSoonMedicines}</strong>
        </div>
        <div className="stat-card danger-stat">
          <span>Expired</span>
          <strong>{expiredMedicines}</strong>
        </div>
      </section>

      <section className="dashboard-grid">
        <div className="panel-card overview-panel">
          <h2>Operational Overview</h2>
          <p className="muted-text">
            This decentralized application supports medicine inventory monitoring, stock updates,
            expiry control, and record management through wallet-authorized blockchain transactions.
          </p>

          {account ? (
            <div className="overview-grid">
              <div className="overview-box">
                <span>Connected Wallet</span>
                <strong>{`${account.slice(0, 10)}...${account.slice(-4)}`}</strong>
              </div>
              <div className="overview-box">
                <span>Access Level</span>
                <strong>{isOwner ? "Admin" : "Viewer"}</strong>
              </div>
              <div className="overview-box full-box">
                <span>Owner Wallet</span>
                <strong>{ownerAddress ? `${ownerAddress.slice(0, 10)}...${ownerAddress.slice(-4)}` : "-"}</strong>
              </div>
            </div>
          ) : (
            <div className="empty-state compact-empty">
              <p>Wallet not connected</p>
              <span>Connect MetaMask to start using the dashboard.</span>
            </div>
          )}
        </div>

        <div className="panel-card history-card upgraded-history">
          <div className="history-header">
            <h2>Recent Activity</h2>
            <button className="small-btn" onClick={clearHistory}>
              Clear
            </button>
          </div>

          {historyItems.length === 0 ? (
            <div className="empty-state compact-empty">
              <p>No recent actions yet.</p>
              <span>Your latest blockchain and dashboard actions will appear here.</span>
            </div>
          ) : (
            <div className="history-list">
              {historyItems.map((item, index) => (
                <div className="history-item" key={`${item.time}-${index}`}>
                  <span>{item.text}</span>
                  <strong>{item.time}</strong>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  );

  const renderManagePage = () => (
    <section className="manage-grid">
      <div className="panel-card">
        <h2>Add Medicine</h2>
        {isOwner ? (
          <form className="form-grid" onSubmit={addMedicine}>
            <input name="name" placeholder="Medicine Name" value={formData.name} onChange={handleFormChange} required />
            <input name="batchNumber" placeholder="Batch Number" value={formData.batchNumber} onChange={handleFormChange} required />
            <input name="manufacturer" placeholder="Manufacturer" value={formData.manufacturer} onChange={handleFormChange} required />
            <input name="price" type="number" placeholder="Price" value={formData.price} onChange={handleFormChange} required />
            <input name="quantity" type="number" placeholder="Quantity" value={formData.quantity} onChange={handleFormChange} required />
            <input name="expiryDate" placeholder="Expiry Date" value={formData.expiryDate} onChange={handleFormChange} required />
            <button type="submit" className="full-width" disabled={loadingAction === "add"}>
              {loadingAction === "add" ? "Processing..." : "Add Medicine"}
            </button>
          </form>
        ) : (
          <p className="muted-text">Only the contract owner can add medicines.</p>
        )}
      </div>

      <div className="panel-card">
        <h2>Update Stock</h2>
        {isOwner ? (
          <form className="form-grid single-column" onSubmit={updateStock}>
            <input name="id" type="number" placeholder="Medicine ID" value={stockData.id} onChange={handleStockChange} required />
            <input name="quantity" type="number" placeholder="New Quantity" value={stockData.quantity} onChange={handleStockChange} required />
            <button type="submit" disabled={loadingAction === "stock"}>
              {loadingAction === "stock" ? "Processing..." : "Update Stock"}
            </button>
          </form>
        ) : (
          <p className="muted-text">Only the contract owner can update stock.</p>
        )}
      </div>

      <div className="panel-card">
        <h2>Search Medicine</h2>
        <form
          className="form-grid single-column"
          onSubmit={(e) => {
            e.preventDefault();
            searchMedicineById();
          }}
        >
          <input
            type="text"
            placeholder="Search by Medicine ID or Name"
            value={searchId}
            onChange={(e) => setSearchId(e.target.value)}
          />
          <button type="submit">Search</button>
        </form>

        {searchedMedicine ? (
          <div className="search-result">
            <div><span>Name</span><strong>{searchedMedicine.name}</strong></div>
            <div><span>Batch</span><strong>{searchedMedicine.batchNumber}</strong></div>
            <div><span>Manufacturer</span><strong>{searchedMedicine.manufacturer}</strong></div>
            <div><span>Quantity</span><strong>{searchedMedicine.quantity.toString()}</strong></div>
            <div><span>Expiry Date</span><strong>{searchedMedicine.expiryDate}</strong></div>
            <div>
              <span>Status</span>
              <strong>
                <span
                  className={
                    searchedMedicine.isExpired
                      ? "status-badge expired"
                      : isExpiringSoon(searchedMedicine)
                        ? "status-badge warning"
                        : Number(searchedMedicine.quantity) < 20
                          ? "status-badge low"
                          : "status-badge active"
                  }
                >
                  {searchedMedicine.isExpired
                    ? "Expired"
                    : isExpiringSoon(searchedMedicine)
                      ? "Expiring Soon"
                      : Number(searchedMedicine.quantity) < 20
                        ? "Low Stock"
                        : "In Stock"}
                </span>
              </strong>
            </div>
          </div>
        ) : (
          <div className="empty-state compact-empty">
            <p>No result yet</p>
            <span>Search using a medicine ID or name</span>
          </div>
        )}
      </div>

      <div className="panel-card manage-full">
        <h2>Edit Medicine</h2>
        {isOwner ? (
          <>
            <div className="edit-load-row">
              <input
                name="id"
                type="number"
                placeholder="Medicine ID to edit"
                value={editData.id}
                onChange={handleEditChange}
              />
              <button type="button" onClick={() => loadMedicineIntoEdit()}>
                Load
              </button>
            </div>

            <form className="form-grid" onSubmit={updateMedicine}>
              <input name="name" placeholder="Medicine Name" value={editData.name} onChange={handleEditChange} required />
              <input name="batchNumber" placeholder="Batch Number" value={editData.batchNumber} onChange={handleEditChange} required />
              <input name="manufacturer" placeholder="Manufacturer" value={editData.manufacturer} onChange={handleEditChange} required />
              <input name="price" type="number" placeholder="Price" value={editData.price} onChange={handleEditChange} required />
              <input name="quantity" type="number" placeholder="Quantity" value={editData.quantity} onChange={handleEditChange} required />
              <input name="expiryDate" placeholder="Expiry Date" value={editData.expiryDate} onChange={handleEditChange} required />
              <button type="submit" className="full-width" disabled={loadingAction === "edit"}>
                {loadingAction === "edit" ? "Processing..." : "Save Changes"}
              </button>
            </form>
          </>
        ) : (
          <p className="muted-text">Only the contract owner can edit medicine records.</p>
        )}
      </div>
    </section>
  );

  const renderInventoryPage = () => (
    <section className="inventory-card">
      <div className="inventory-header">
        <div>
          <h2>Inventory Records</h2>
          <p className="muted-text">
            View all medicine records currently stored in the smart contract.
          </p>
        </div>

        <div className="table-controls">
          <button className="export-btn" onClick={exportToCSV}>
            Export CSV
          </button>

          <select
            className="sort-select"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
          >
            <option value="newest">Newest</option>
            <option value="quantity-desc">Quantity High-Low</option>
            <option value="quantity-asc">Quantity Low-High</option>
            <option value="expiry">Expiry Date</option>
          </select>

          <div className="filter-group">
            <button className={activeFilter === "all" ? "filter-btn active-filter" : "filter-btn"} onClick={() => setActiveFilter("all")}>All</button>
            <button className={activeFilter === "active" ? "filter-btn active-filter" : "filter-btn"} onClick={() => setActiveFilter("active")}>Active</button>
            <button className={activeFilter === "low" ? "filter-btn active-filter" : "filter-btn"} onClick={() => setActiveFilter("low")}>Low Stock</button>
            <button className={activeFilter === "expired" ? "filter-btn active-filter" : "filter-btn"} onClick={() => setActiveFilter("expired")}>Expired</button>
          </div>
        </div>
      </div>

      {filteredMedicines.length === 0 ? (
        <div className="empty-state">
          <p>No inventory records found.</p>
          <span>Add your first medicine or change the current filter.</span>
        </div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Name</th>
                <th>Batch</th>
                <th>Manufacturer</th>
                <th>Price</th>
                <th>Quantity</th>
                <th>Expiry Date</th>
                <th>Status</th>
                <th>Quick Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredMedicines.map((medicine) => {
                const lowStockRow = Number(medicine.quantity) < 20 && !medicine.isExpired;

                return (
                  <tr
                    key={medicine.id.toString()}
                    className={lowStockRow ? "low-row" : ""}
                    onClick={() => isOwner && loadMedicineIntoEdit(medicine)}
                  >
                    <td>{medicine.id.toString()}</td>
                    <td>{medicine.name}</td>
                    <td>{medicine.batchNumber}</td>
                    <td>{medicine.manufacturer}</td>
                    <td>{medicine.price.toString()}</td>
                    <td>{medicine.quantity.toString()}</td>
                    <td>{medicine.expiryDate}</td>
                    <td>
                      <span
                        className={
                          medicine.isExpired
                            ? "status-badge expired"
                            : isExpiringSoon(medicine)
                              ? "status-badge warning"
                              : Number(medicine.quantity) < 20
                                ? "status-badge low"
                                : "status-badge active"
                        }
                      >
                        {medicine.isExpired
                          ? "Expired"
                          : isExpiringSoon(medicine)
                            ? "Expiring Soon"
                            : Number(medicine.quantity) < 20
                              ? "Low Stock"
                              : "In Stock"}
                      </span>
                    </td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <div className="quick-actions">
                        {isOwner && !medicine.isExpired ? (
                          <>
                            <button
                              className="small-btn"
                              disabled={loadingAction === `plus-${medicine.id.toString()}`}
                              onClick={() =>
                                quickAddStock(
                                  medicine.id.toString(),
                                  medicine.quantity.toString()
                                )
                              }
                            >
                              {loadingAction === `plus-${medicine.id.toString()}` ? "..." : "+10 Stock"}
                            </button>
                            <button
                              className="danger-btn small-btn"
                              disabled={loadingAction === `expire-${medicine.id.toString()}`}
                              onClick={() => markExpired(medicine.id.toString())}
                            >
                              {loadingAction === `expire-${medicine.id.toString()}` ? "..." : "Mark Expired"}
                            </button>
                          </>
                        ) : (
                          <span className="muted-text">Admin only</span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {account && (
        <p className="owner-note">Owner wallet: {ownerAddress}</p>
      )}
    </section>
  );

  return (
    <div className="app">
      <div className="container">
        <header className="topbar">
          <div>
            <h1>PharmaChain Inventory System</h1>
            <p className="topbar-subtitle">
              Manage medicine stock, search records, edit entries, and monitor expiry status.
            </p>
          </div>

          <div className="topbar-right">
            <div className="page-tabs">
              <button
                className={page === "dashboard" ? "tab-btn active-tab" : "tab-btn"}
                onClick={() => setPage("dashboard")}
              >
                Dashboard
              </button>
              <button
                className={page === "manage" ? "tab-btn active-tab" : "tab-btn"}
                onClick={() => setPage("manage")}
              >
                Manage Medicines
              </button>
              <button
                className={page === "inventory" ? "tab-btn active-tab" : "tab-btn"}
                onClick={() => setPage("inventory")}
              >
                Inventory
              </button>
            </div>

            {account ? (
              <>
                <div className="top-chip">{account.slice(0, 8)}...{account.slice(-4)}</div>
                <div className={`top-chip role ${isOwner ? "admin" : "viewer"}`}>
                  {isOwner ? "Admin" : "Viewer"}
                </div>
              </>
            ) : (
              <button onClick={connectWallet} disabled={loadingAction === "connect"}>
                {loadingAction === "connect" ? "Connecting..." : "Connect MetaMask"}
              </button>
            )}
          </div>
        </header>

        {statusMessage && (
          <div className={`message-box ${statusType}`}>
            {statusMessage}
          </div>
        )}

        {page === "dashboard" && renderDashboardPage()}
        {page === "manage" && renderManagePage()}
        {page === "inventory" && renderInventoryPage()}
      </div>
    </div>
  );
}

export default App;