export async function ambilUser(role) {
    const res = await fetch("/api/auth/me");

    if (!res.ok) { 
        location.replace("/login.html"); 
        throw new Error("401"); 
    }
    const { user } = await res.json();

    if (user.perlu_ganti_password) { 
        location.replace("/change-password.html"); 
        throw new Error("pw"); 
    }

    if (role && user.role !== role) { 
        location.replace("/"); throw new Error("role"); 
    }

    return user;
}