import ReactDOM from "react-dom";
import { Box } from "@mui/material";
import PropTypes from "prop-types";

/**
 * FloatingBar
 * A reusable top-level floating container that always appears
 * above headers/footers — even on iOS.
 *
 * Usage:
 * <FloatingBar top={60}>
 *   <MyActionBar />
 * </FloatingBar>
 */
export default function FloatingBar({ top = 60, children, sx = {} }) {
  return ReactDOM.createPortal(
    <Box
      sx={{
        position: "fixed",
        top,
        //left: "50%",
        transform: "translateX(-50%)",
        zIndex: 999999, // always on top
        WebkitTransform: "translate3d(0,0,0)", // iOS Safari fix
        isolation: "isolate",
        pointerEvents: "auto",
        ...sx, // custom styles passed from parent
      }}
    >
      {children}
    </Box>,
    document.body // ⬅️ ensures it’s above everything
  );
}

FloatingBar.propTypes = {
  top: PropTypes.number,
  children: PropTypes.node.isRequired,
  sx: PropTypes.object,
};
