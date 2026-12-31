import { Component, type ErrorInfo, type ReactNode } from "react";
import { Box, Button, Card, CardContent, Container, CssBaseline, Typography } from "@mui/material";
import { ThemeProvider } from "@mui/material/styles";
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";
import ReplayRoundedIcon from "@mui/icons-material/ReplayRounded";
import { createWeatherTheme } from "../theme/weatherTheme";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

const fallbackTheme = createWeatherTheme("dynamic", "clear-day");

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: "" };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || "Unexpected rendering error." };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("WeatherApp ErrorBoundary:", error, info);
  }

  handleReset = () => {
    this.setState({ hasError: false, message: "" });
  };

  render() {
    if (this.state.hasError) {
      return (
        <ThemeProvider theme={fallbackTheme}>
          <CssBaseline />
          <Box
            sx={{
              minHeight: "100vh",
              background: fallbackTheme.weather.bgGradient,
              display: "flex",
              alignItems: "flex-start",
              pt: 8,
            }}
          >
            <Container maxWidth="sm">
              <Card>
                <CardContent sx={{ textAlign: "center", p: 5 }}>
                  <WarningAmberRoundedIcon
                    sx={{
                      fontSize: 40,
                      color: fallbackTheme.weather.accentWarm,
                      mb: 2,
                    }}
                  />
                  <Typography variant="h5" component="h1" sx={{ mb: 1, fontWeight: 700 }}>
                    Something went wrong
                  </Typography>
                  <Typography
                    variant="body2"
                    sx={{ color: fallbackTheme.weather.textSecondary, mb: 3 }}
                  >
                    {this.state.message}
                  </Typography>
                  <Button
                    variant="outlined"
                    startIcon={<ReplayRoundedIcon />}
                    onClick={this.handleReset}
                  >
                    Try again
                  </Button>
                </CardContent>
              </Card>
            </Container>
          </Box>
        </ThemeProvider>
      );
    }

    return this.props.children;
  }
}
