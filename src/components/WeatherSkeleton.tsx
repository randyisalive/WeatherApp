import { Box, Card, CardContent, Skeleton, Stack } from "@mui/material";

export function WeatherSkeleton() {
  return (
    <Stack spacing={3} aria-busy="true" aria-label="Loading weather forecast">
      <Card>
        <CardContent
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", md: "1.4fr 1fr" },
            gap: 2.5,
            alignItems: "center",
            p: { xs: 2.5, md: "24px 32px" },
          }}
        >
          <Box>
            <Skeleton variant="rounded" width={210} height={38} sx={{ mb: 1.5 }} />
            <Skeleton variant="rounded" width={150} height={18} sx={{ mb: 3 }} />
            <Stack direction="row" spacing={2} sx={{ alignItems: "center" }}>
              <Skeleton variant="circular" width={72} height={72} />
              <Skeleton variant="rounded" width={130} height={68} />
            </Stack>
          </Box>
          <Box sx={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 1.5 }}>
            {Array.from({ length: 4 }).map((_, idx) => (
              <Skeleton key={idx} variant="rounded" height={76} sx={{ borderRadius: "18px" }} />
            ))}
          </Box>
        </CardContent>
      </Card>

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", lg: "minmax(0, 1.85fr) minmax(320px, 1fr)" },
          gap: 2.5,
          alignItems: "start",
        }}
      >
        <Stack spacing={2.5}>
          <Card>
            <CardContent sx={{ p: 2.5 }}>
              <Skeleton variant="rounded" width={180} height={18} sx={{ mb: 2.25 }} />
              <Skeleton variant="rounded" width="100%" height={140} sx={{ mb: 1.75 }} />
              <Stack direction="row" spacing={1.25}>
                {Array.from({ length: 6 }).map((_, idx) => (
                  <Skeleton
                    key={idx}
                    variant="rounded"
                    height={84}
                    sx={{ flex: 1, borderRadius: "16px" }}
                  />
                ))}
              </Stack>
            </CardContent>
          </Card>

          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: {
                xs: "1fr",
                sm: "repeat(2, minmax(0, 1fr))",
                md: "repeat(3, minmax(0, 1fr))",
              },
              gap: 2,
            }}
          >
            {Array.from({ length: 6 }).map((_, idx) => (
              <Card key={idx}>
                <CardContent sx={{ p: 2.5 }}>
                  <Skeleton variant="rounded" width={90} height={14} sx={{ mb: 2.25 }} />
                  <Skeleton variant="rounded" width={110} height={34} sx={{ mb: 1.5 }} />
                  <Skeleton variant="rounded" width="100%" height={60} />
                </CardContent>
              </Card>
            ))}
          </Box>
        </Stack>

        <Card>
          <CardContent sx={{ p: 2.5 }}>
            <Skeleton variant="rounded" width={140} height={18} sx={{ mb: 2.25 }} />
            <Stack spacing={1.5}>
              {Array.from({ length: 10 }).map((_, idx) => (
                <Skeleton key={idx} variant="rounded" width="100%" height={34} />
              ))}
            </Stack>
          </CardContent>
        </Card>
      </Box>
    </Stack>
  );
}
