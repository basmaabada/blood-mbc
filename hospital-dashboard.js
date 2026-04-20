document.addEventListener('DOMContentLoaded', function() {
    const db = firebase.firestore();
    const auth = firebase.auth();

    const hospitalNameHeader = document.getElementById('hospital-name-header');
    const bloodStockGrid = document.getElementById('hospital-blood-stock-grid');
    const requestsTable = document.getElementById('hospital-requests-table').getElementsByTagName('tbody')[0];
    const logoutBtn = document.getElementById('logout-btn');

    let currentUser = null;
    let hospitalDocRef = null;

    // 1. Authentication State Observer
    auth.onAuthStateChanged(user => {
        if (user) {
            currentUser = user;
            // DEBUGGING LOG
            console.log('Auth state changed. Current hospital user UID:', currentUser.uid);
            hospitalDocRef = db.collection('hospitals').doc(currentUser.uid);
            loadHospitalData();
        } else {
            window.location.href = 'login.html';
        }
    });

    // 2. Load all hospital data
    function loadHospitalData() {
        hospitalDocRef.get().then(doc => {
            if (doc.exists) {
                const hospitalData = doc.data();
                hospitalNameHeader.textContent = `مرحباً، ${hospitalData.name}`;
                displayBloodStock(hospitalData.bloodStock || {});
                setupRequestsListener();
            } else {
                hospitalNameHeader.textContent = "خطأ: لم يتم العثور على بيانات المستشفى.";
                 console.error("Error: No hospital document found for this user.");
            }
        }).catch(error => {
            console.error("Error getting hospital data: ", error);
            hospitalNameHeader.textContent = "حدث خطأ أثناء تحميل البيانات.";
        });
    }

    // 3. Display and manage blood stock
    function displayBloodStock(stock) {
        bloodStockGrid.innerHTML = ''; 
        const bloodTypes = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

        bloodTypes.forEach(type => {
            const count = stock[type] || 0;
            const stockCard = document.createElement('div');
            stockCard.className = 'stat-card interactive';
            stockCard.innerHTML = `
                <h3>${type}</h3>
                <h2>${count}</h2>
                <div class="stock-controls">
                    <button onclick="updateStock('${type}', ${count + 1})">+</button>
                    <button onclick="updateStock('${type}', ${Math.max(0, count - 1)})">-</button>
                </div>
            `;
            bloodStockGrid.appendChild(stockCard);
        });
    }
    
    // 4. Update stock function
    window.updateStock = (bloodType, newCount) => {
        if (!hospitalDocRef) return;
        hospitalDocRef.update({ [`bloodStock.${bloodType}`]: newCount }).then(() => {
            loadHospitalData(); 
        }).catch(error => {
            console.error("Error updating stock: ", error);
        });
    };

    // 5. Setup a real-time listener for requests
    function setupRequestsListener() {
        if (!currentUser || !currentUser.uid) {
            console.error("Cannot setup listener: currentUser or UID is missing.");
            return;
        }

        requestsTable.innerHTML = '<tr><td colspan="4">جاري تحميل الطلبات...</td></tr>';
        
        // DEBUGGING LOG
        console.log(`Setting up request listener for hospitalId == ${currentUser.uid}`);

        db.collection('urgentRequests')
          .where('hospitalId', '==', currentUser.uid)
          .orderBy('timestamp', 'desc')
          .onSnapshot(querySnapshot => {
              // DEBUGGING LOG
              console.log(`Received ${querySnapshot.size} requests from snapshot.`);

              requestsTable.innerHTML = '';
              if (querySnapshot.empty) {
                  requestsTable.innerHTML = '<tr><td colspan="4">لا توجد طلبات حالية.</td></tr>';
                  return;
              }
              querySnapshot.forEach(doc => {
                  const request = doc.data();
                  const requestDate = request.timestamp ? request.timestamp.toDate().toLocaleDateString('ar-EG') : 'غير محدد';
                  const row = requestsTable.insertRow();
                  row.innerHTML = `
                      <td>${request.bloodType}</td>
                      <td>${requestDate}</td>
                      <td><span class="status-badge status-available">نشط</span></td>
                      <td><button class="btn-danger" onclick="deleteRequest('${doc.id}')">حذف</button></td>
                  `;
              });
          }, error => {
            console.error("Error with requests snapshot: ", error);
            requestsTable.innerHTML = '<tr><td colspan="4">حدث خطأ أثناء تحميل الطلبات.</td></tr>';
        });
    }

    // 6. Delete request function
    window.deleteRequest = (requestId) => {
        if(confirm('هل أنت متأكد من حذف هذا الطلب؟')) {
            db.collection('urgentRequests').doc(requestId).delete().catch(error => {
                console.error("Error deleting request: ", error);
            });
        }
    }

    // 7. Logout functionality
    logoutBtn.addEventListener('click', (e) => {
        e.preventDefault();
        auth.signOut().then(() => {
            window.location.href = 'index.html';
        }).catch(error => {
            console.error('Logout Error', error);
        });
    });
});
