import React from "react";
import { Link } from "react-router-dom";
import HomeNavbar from "../components/HomeNavbar";

const NotFound = () => (
    <div className="min-h-screen flex flex-col">
        <HomeNavbar />
        <div className="flex-1 flex flex-col items-center justify-center text-center px-6 py-20">
            <p className="text-6xl font-extrabold text-[#E53E3E]">404</p>
            <h1 className="mt-4 text-2xl font-bold text-gray-900">Page not found</h1>
            <p className="mt-2 text-gray-600">The page you are looking for doesn&apos;t exist or has moved.</p>
            <Link to="/" className="mt-6 bg-[#E53E3E] text-white font-semibold px-6 py-2 rounded-full hover:bg-red-700 transition">
                Back to Home
            </Link>
        </div>
    </div>
);

export default NotFound;
