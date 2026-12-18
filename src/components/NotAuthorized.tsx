import { ShieldX } from "lucide-react";
import { useNavigate } from "react-router-dom";

const NotAuthorized = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-[80vh] flex items-center justify-center bg-gray-100 dark:bg-gray-900 px-4">
      <div className="bg-white dark:bg-gray-800 shadow-xl rounded-2xl p-8 max-w-md w-full text-center">
        {/* Icon */}
        <div className="flex justify-center mb-4">
          <div className="bg-red-100 dark:bg-red-900 p-4 rounded-full">
            <ShieldX className="w-10 h-10 text-red-600 dark:text-red-400" />
          </div>
        </div>

        {/* Title */}
        <h2 className="text-2xl font-semibold text-gray-800 dark:text-white">
          Access Denied
        </h2>

        {/* Message */}
        <p className="text-gray-500 dark:text-gray-300 mt-2">
          You don’t have permission to view this page.
        </p>

        {/* Buttons */}
        <div className="flex gap-3 mt-6 justify-center">
          <button
            onClick={() => navigate(-1)}
            className="px-4 py-2 rounded-lg bg-gray-200 hover:bg-gray-300 text-gray-700 transition"
          >
            Go Back
          </button>

          <button
            onClick={() => navigate("/")}
            className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition"
          >
            Go Home
          </button>
        </div>
      </div>
    </div>
  );
};

export default NotAuthorized;
