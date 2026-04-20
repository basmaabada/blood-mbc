document.addEventListener('DOMContentLoaded', () => {
    const auth = firebase.auth();
    const db = firebase.firestore();

    const loginForm = document.getElementById('login-form');
    const feedbackDiv = document.getElementById('login-feedback');

    // *** FIX: Only add the event listener if the login form exists on the page ***
    if (loginForm) {
        loginForm.addEventListener('submit', (e) => {
            e.preventDefault();

            const email = document.getElementById('email').value;
            const password = document.getElementById('password').value;

            if (!email || !password) {
                showFeedback('الرجاء إدخال البريد الإلكتروني وكلمة المرور.', 'error');
                return;
            }

            showFeedback('جاري تسجيل الدخول...', 'info');

            auth.signInWithEmailAndPassword(email, password)
                .then(userCredential => {
                    const user = userCredential.user;
                    checkUserRoleAndRedirect(user);
                })
                .catch(error => {
                    console.error('Login Error:', error);
                    if (error.code === 'auth/user-not-found' || error.code === 'auth/wrong-password') {
                        showFeedback('البريد الإلكتروني أو كلمة المرور غير صحيحة.', 'error');
                    } else {
                        showFeedback('حدث خطأ أثناء تسجيل الدخول.', 'error');
                    }
                });
        });
    }

    function checkUserRoleAndRedirect(user) {
        // Check if the user's UID exists in the 'hospitals' collection
        const hospitalDocRef = db.collection('hospitals').doc(user.uid);

        hospitalDocRef.get()
            .then(doc => {
                if (doc.exists) {
                    // This is a hospital user
                    console.log('Hospital user detected. Redirecting to hospital dashboard.');
                    window.location.href = 'hospital-dashboard.html';
                } else {
                    // This is assumed to be an admin user
                    // For more security, you could have an 'admins' collection
                    console.log('Admin user detected. Redirecting to main dashboard.');
                    window.location.href = 'dashboard.html';
                }
            })
            .catch(error => {
                console.error('Error checking user role:', error);
                showFeedback('حدث خطأ بعد تسجيل الدخول. لا يمكن تحديد الدور.', 'error');
                auth.signOut(); // Sign out the user to be safe
            });
    }

    function showFeedback(message, type) {
        // *** FIX: Also check if the feedback div exists ***
        if (feedbackDiv) {
            feedbackDiv.textContent = message;
            feedbackDiv.className = `feedback ${type}`;
            feedbackDiv.style.display = 'block';
        }
    }
});
