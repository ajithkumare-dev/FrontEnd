import LoaderGif from "../../assets/images/loading2.png";
import "./Loader.css";

const Loader = () => {
  return (
    <div className="fullscreen-loader">
    <img 
      src={LoaderGif} 
      alt="Loading" 
      className="loading-img"
    />
  </div>
  
  );
};

export default Loader;
