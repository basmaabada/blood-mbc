document.addEventListener('DOMContentLoaded', () => {
    const db = firebase.firestore();
    const auth = firebase.auth();

    // --- Basic Auth Guard ---
    auth.onAuthStateChanged(user => {
        if (!user) {
            console.log("No user logged in, redirecting to login page.");
            window.location.href = 'login.html';
        }
    });

    // --- Logout Button ---
    const logoutBtn = document.getElementById('logout-btn-main');
    if(logoutBtn) {
        logoutBtn.addEventListener('click', (e) => {
            e.preventDefault();
            auth.signOut().then(() => {
                window.location.href = 'index.html';
            }).catch(error => {
                console.error("Logout Error", error);
            });
        });
    }

    // --- Tab Switching Logic for Dashboard ---
    window.openDashboardTab = (event, tabName) => {
        document.querySelectorAll('.tab-content').forEach(tab => tab.style.display = 'none');
        document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
        document.getElementById(tabName).style.display = 'block';
        event.currentTarget.classList.add('active');
    };
    
    // ====================================================================
    // ADD HOSPITAL MODAL & FORM LOGIC
    // ====================================================================
    const modal = document.getElementById('add-hospital-modal');
    const addHospitalBtn = document.getElementById('add-hospital-btn');
    const closeBtn = document.querySelector('.modal .close-btn');
    const addHospitalForm = document.getElementById('add-hospital-form');

    if (addHospitalBtn) {
        addHospitalBtn.onclick = () => { modal.style.display = 'flex'; }; 
    }
    if (closeBtn) {
        closeBtn.onclick = () => { modal.style.display = 'none'; };
    }
    window.onclick = (event) => {
        if (event.target == modal) {
            modal.style.display = 'none';
        }
    };

    if (addHospitalForm) {
        addHospitalForm.addEventListener('submit', (e) => {
            e.preventDefault();
            
            const email = document.getElementById('hosp-email').value;
            const password = document.getElementById('hosp-password').value;
            const name = document.getElementById('hosp-name').value;
            const address = document.getElementById('hosp-address').value;
            const phone = document.getElementById('hosp-phone').value;
            const lat = document.getElementById('hosp-lat').value;
            const lng = document.getElementById('hosp-lng').value;

            if (!email || !password || !name || !address || !lat || !lng) {
                alert('الرجاء ملء جميع الحقول المطلوبة.');
                return;
            }
             if (password.length < 6) {
                alert("يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.");
                return;
            }

            auth.createUserWithEmailAndPassword(email, password)
                .then(userCredential => {
                    const hospitalId = userCredential.user.uid;
                    return db.collection('hospitals').doc(hospitalId).set({
                        name: name,
                        address: address,
                        phone: phone,
                        lat: parseFloat(lat),
                        lng: parseFloat(lng)
                    });
                })
                .then(() => {
                    alert('تم إنشاء حساب المستشفى وحفظ البيانات بنجاح!');
                    addHospitalForm.reset();
                    modal.style.display = 'none';
                })
                .catch(error => {
                    console.error('Error creating hospital:', error);
                    if (error.code === 'auth/email-already-in-use') {
                        alert('هذا البريد الإلكتروني مستخدم بالفعل. الرجاء استخدام بريد آخر.');
                    } else {
                        alert('حدث خطأ أثناء إنشاء المستشفى.');
                    }
                });
        });
    }

    // ====================================================================
    // DATA FETCHING AND DISPLAY FUNCTIONS (NOW WITH RESPONSIVE DATA-LABELS)
    // ====================================================================

    function loadRequests() {
        const tableBody = document.querySelector('#requests-table tbody');
        if (!tableBody) return;
        tableBody.innerHTML = '<tr><td colspan="6">جاري تحميل الطلبات...</td></tr>'; 

        db.collection('urgentRequests').orderBy('timestamp', 'desc').onSnapshot(snapshot => {
            if (snapshot.empty) {
                tableBody.innerHTML = '<tr><td colspan="6">لا توجد طلبات حالياً.</td></tr>';
                return;
            }

            let html = '';
            snapshot.forEach(doc => {
                const request = doc.data();
                const date = request.timestamp ? request.timestamp.toDate().toLocaleDateString('ar-EG') : 'غير محدد';
                const status = request.isUrgent ? '<span class="status-urgent">عاجل</span>' : '<span class="status-normal">عادي</span>';
                
                html += `
                    <tr data-id="${doc.id}">
                        <td data-label="المستشفى">${request.hospitalName || 'غير متوفر'}</td>
                        <td data-label="فصيلة الدم">${request.bloodType || 'غير محدد'}</td>
                        <td data-label="الحالة">${status}</td>
                        <td data-label="الهاتف">${request.phone || 'غير متوفر'}</td>
                        <td data-label="التاريخ">${date}</td>
                        <td data-label="إجراء"><button class="btn-delete" onclick="deleteDocument('urgentRequests', '${doc.id}')">حذف</button></td>
                    </tr>
                `;
            });
            tableBody.innerHTML = html;
        }, error => {
            console.error("Error fetching requests: ", error);
            tableBody.innerHTML = '<tr><td colspan="6">حدث خطأ في تحميل الطلبات.</td></tr>';
        });
    }

    function loadDonors() {
        const tableBody = document.querySelector('#donors-table tbody');
        if (!tableBody) return;
        tableBody.innerHTML = '<tr><td colspan="5">جاري تحميل بيانات المتبرعين...</td></tr>';

        db.collection('donors').orderBy('timestamp', 'desc').onSnapshot(snapshot => {
            if (snapshot.empty) {
                tableBody.innerHTML = '<tr><td colspan="5">لا يوجد متبرعون مسجلون.</td></tr>';
                return;
            }
            let html = '';
            snapshot.forEach(doc => {
                const donor = doc.data();
                html += `
                    <tr data-id="${doc.id}">
                        <td data-label="الاسم">${donor.name}</td>
                        <td data-label="فصيلة الدم">${donor.bloodType}</td>
                        <td data-label="الهاتف">${donor.phone}</td>
                        <td data-label="العمر">${donor.age}</td>
                        <td data-label="أمراض مزمنة">${donor.conditions || 'لا يوجد'}</td>
                    </tr>
                `;
            });
            tableBody.innerHTML = html;
        }, error => {
            console.error("Error fetching donors: ", error);
             tableBody.innerHTML = '<tr><td colspan="5">حدث خطأ في تحميل البيانات.</td></tr>';
        });
    }

    function loadHospitals() {
        const tableBody = document.querySelector('#hospitals-table tbody');
        if (!tableBody) return;
        tableBody.innerHTML = '<tr><td colspan="4">جاري تحميل قائمة المستشفيات...</td></tr>';

        db.collection('hospitals').onSnapshot(snapshot => {
            if (snapshot.empty) {
                tableBody.innerHTML = '<tr><td colspan="4">لا توجد مستشفيات مسجلة.</td></tr>';
                return;
            }
            let html = '';
            snapshot.forEach(doc => {
                const hospital = doc.data();
                html += `
                    <tr data-id="${doc.id}">
                        <td data-label="الاسم">${hospital.name}</td>
                        <td data-label="العنوان">${hospital.address}</td>
                        <td data-label="الهاتف">${hospital.phone || 'غير متوفر'}</td>
                        <td data-label="إجراء"><button class="btn-delete" onclick="deleteDocument('hospitals', '${doc.id}')">حذف</button></td>
                    </tr>
                `;
            });
            tableBody.innerHTML = html;
        }, error => {
            console.error("Error fetching hospitals: ", error);
            tableBody.innerHTML = '<tr><td colspan="4">حدث خطأ في تحميل البيانات.</td></tr>';
        });
    }
    
    window.deleteDocument = (collectionName, docId) => {
        if (confirm('هل أنت متأكد أنك تريد حذف هذا العنصر؟ لا يمكن التراجع عن هذا الإجراء.')) {
            db.collection(collectionName).doc(docId).delete()
                .then(() => {
                    console.log(`${collectionName} document ${docId} deleted successfully.`);
                })
                .catch(error => {
                    console.error(`Error deleting ${collectionName} document:`, error);
                    alert('حدث خطأ أثناء محاولة الحذف.');
                });
        }
    };

    // Initial data load
    loadRequests();
    loadDonors();
    loadHospitals();
});
