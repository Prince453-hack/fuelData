"use client";

import { useState, useEffect } from "react";
import { format } from "date-fns";
import {
  Calendar as CalendarIcon,
  Loader2,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface FuelData {
  id: number;
  sys_service_id: number;
  gps_time: string;
  rec_time: string;
  rv: number;
  av: number;
  timeinepoc: number;
  odometer: number;
  gps_latitude: string;
  gps_longitude: string;
  filling: number;
  fillingtheftaddress: string;
  fueltype: string;
}

interface ApiResponse {
  data?: FuelData[] | {};
  message?: string;
  status?: number;
  [key: string]: any; // Allow other properties
}

type SortField = keyof FuelData;
type SortDirection = "asc" | "desc" | null;

export default function Home() {
  const [data, setData] = useState<FuelData[]>([]);
  const [sortedData, setSortedData] = useState<FuelData[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [startDate, setStartDate] = useState<Date>(new Date());
  const [endDate, setEndDate] = useState<Date>(new Date());
  const [sortField, setSortField] = useState<SortField | null>(null);
  const [sortDirection, setSortDirection] = useState<SortDirection>(null);
  const [sysServiceId, setSysServiceId] = useState<string>("12449386");
  const [userId, setUserId] = useState<string>("8331933");
  const [fuelTypeFilters, setFuelTypeFilters] = useState({
    Fuel: true,
    "Fuel Filling": true,
    "Fuel Theft": true,
  });
  const [columnVisibility, setColumnVisibility] = useState({
    rv: true,
    av: true,
    fueltype: true,
    gps_time: true,
    rec_time: true,
    filling: true,
  });

  // Handle fuel type filter checkbox changes
  const handleFuelTypeFilterChange = (fuelType: string, checked: boolean) => {
    setFuelTypeFilters((prev) => ({
      ...prev,
      [fuelType]: checked,
    }));
  };

  // Handle column visibility changes
  const handleColumnVisibilityChange = (column: string, checked: boolean) => {
    setColumnVisibility((prev) => ({
      ...prev,
      [column]: checked,
    }));
  };

  // Apply fuel type filters to data
  const applyFuelTypeFilters = (dataToFilter: FuelData[]) => {
    return dataToFilter.filter((item) => {
      // Always keep non-empty fueltype records that are selected in filters
      return (
        item.fueltype !== "" &&
        fuelTypeFilters[item.fueltype as keyof typeof fuelTypeFilters]
      );
    });
  };
  const formatDateForAPI = (date: Date, isEndDate: boolean = false) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    const time = isEndDate ? "23:59" : "00:00";
    return `${year}-${month}-${day}+${time}`;
  };

  // Sorting function
  const sortData = (
    field: SortField,
    direction: SortDirection,
    dataToSort: FuelData[]
  ) => {
    if (!direction) return dataToSort;

    return [...dataToSort].sort((a, b) => {
      let aValue = a[field];
      let bValue = b[field];

      // Handle different data types
      if (field === "gps_time" || field === "rec_time") {
        aValue = new Date(aValue as string).getTime();
        bValue = new Date(bValue as string).getTime();
      } else if (typeof aValue === "string") {
        aValue = aValue.toLowerCase();
        bValue = (bValue as string).toLowerCase();
      }

      if (direction === "asc") {
        return aValue < bValue ? -1 : aValue > bValue ? 1 : 0;
      } else {
        return aValue > bValue ? -1 : aValue < bValue ? 1 : 0;
      }
    });
  };

  // Handle column header click for sorting
  const handleSort = (field: SortField) => {
    let newDirection: SortDirection = "asc";

    if (sortField === field) {
      if (sortDirection === "asc") {
        newDirection = "desc";
      } else if (sortDirection === "desc") {
        newDirection = null;
      } else {
        newDirection = "asc";
      }
    }

    setSortField(newDirection ? field : null);
    setSortDirection(newDirection);

    // The useEffect will handle the actual sorting with filters applied
  };

  // Get sort icon for column header
  const getSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="ml-2 h-4 w-4 text-gray-400" />;
    }

    if (sortDirection === "asc") {
      return <ArrowUp className="ml-2 h-4 w-4 text-blue-600" />;
    } else if (sortDirection === "desc") {
      return <ArrowDown className="ml-2 h-4 w-4 text-blue-600" />;
    }

    return <ArrowUpDown className="ml-2 h-4 w-4 text-gray-400" />;
  };

  const fetchData = async (
    start: Date,
    end: Date,
    isManualSubmit: boolean = false
  ) => {
    if (isManualSubmit) {
      setIsSubmitting(true);
    } else {
      setLoading(true);
    }
    setError(null);
    try {
      const startDateFormatted = formatDateForAPI(start);
      const endDateFormatted = formatDateForAPI(end, true);

      const response = await fetch(
        `https://gtrac.in:8089/trackingDashboard/getAllfueldatagraph?sys_service_id=${sysServiceId}&startdate=${startDateFormatted}&enddate=${endDateFormatted}&TypeFT=1&userid=${userId}`
      );
      if (!response.ok) {
        throw new Error("Failed to fetch data");
      }

      const result: ApiResponse = await response.json();

      let dataArray: FuelData[] = [];

      if (
        result.message === "No record found" ||
        (result.data && Object.keys(result.data).length === 0)
      ) {
        setData([]);
        setSortedData([]);
        return;
      }

      if (result.data && Array.isArray(result.data)) {
        dataArray = result.data;
      } else if (result.list && Array.isArray(result.list)) {
        dataArray = result.list;
      } else {
        throw new Error("Invalid API response structure or no data available");
      }

      // Keep all data - filtering will be done by checkboxes
      const filteredData = dataArray.filter((item) => item.fueltype !== "");

      // Sort by gps_time in ascending order (oldest first)
      const sortedData = filteredData.sort(
        (a, b) =>
          new Date(a.gps_time).getTime() - new Date(b.gps_time).getTime()
      );

      // Filter out "Fuel" records with RV below 1, but keep all "Fuel Filling" records
      const finalFilteredData = sortedData.filter((item) => {
        if (item.fueltype === "Fuel") {
          return item.rv >= 0; // Only show Fuel records with RV >= 1
        }
        return true; // Keep all other fuel types including "Fuel Filling"
      });

      setData(finalFilteredData);
      setSortedData(finalFilteredData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
    } finally {
      if (isManualSubmit) {
        setIsSubmitting(false);
      } else {
        setLoading(false);
      }
    }
  };

  // Load today's data on component mount
  useEffect(() => {
    fetchData(startDate, endDate, false);
  }, []);

  // Update sortedData when data changes and maintain current sort
  useEffect(() => {
    // First apply fuel type filters, then apply sorting
    const filteredByFuelType = applyFuelTypeFilters(data);

    if (sortField && sortDirection) {
      const sorted = sortData(sortField, sortDirection, filteredByFuelType);
      setSortedData(sorted);
    } else {
      setSortedData(filteredByFuelType);
    }
  }, [data, sortField, sortDirection, fuelTypeFilters]);

  const handleSubmit = () => {
    fetchData(startDate, endDate, true);
  };

  const formatDateTime = (dateString: string) => {
    return new Date(dateString).toLocaleString();
  };

  // Show initial loading screen only on first load
  if (loading && !isSubmitting) {
    return (
      <div className="p-8">
        <h1 className="text-2xl font-bold mb-4">
          Fuel Data (All Fuel Data Graph)
        </h1>
        <div className="flex items-center gap-2">
          <Loader2 className="h-4 w-4 animate-spin" />
          <p>Loading...</p>
        </div>
      </div>
    );
  }

  // Show error screen only if there's an error and we're not submitting
  if (error && !isSubmitting) {
    return (
      <div className="p-8">
        <h1 className="text-2xl font-bold mb-4">
          Fuel Data (All Fuel Data Graph)
        </h1>
        <p className="text-red-500">Error: {error}</p>
      </div>
    );
  }

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold mb-6">
        Fuel Data (All Fuel Data Graph)
      </h1>

      {/* Date Range Picker Section */}
      <div className="mb-6 flex flex-wrap gap-4 items-end">
        <div className="flex flex-col">
          <label className="text-sm font-medium mb-2">Service ID</label>
          <Input
            type="text"
            placeholder="Enter sys_service_id"
            value={sysServiceId}
            onChange={(e) => setSysServiceId(e.target.value)}
            className="w-[200px]"
          />
        </div>

        <div className="flex flex-col">
          <label className="text-sm font-medium mb-2">User ID</label>
          <Input
            type="text"
            placeholder="Enter user id"
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            className="w-[200px]"
          />
        </div>

        <div className="flex flex-col">
          <label className="text-sm font-medium mb-2">Start Date</label>
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant={"outline"}
                className={cn(
                  "w-[240px] justify-start text-left font-normal",
                  !startDate && "text-muted-foreground"
                )}
              >
                <CalendarIcon className="mr-2 h-4 w-4" />
                {startDate ? (
                  format(startDate, "PPP")
                ) : (
                  <span>Pick a date</span>
                )}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="single"
                selected={startDate}
                onSelect={(date) => date && setStartDate(date)}
                initialFocus
              />
            </PopoverContent>
          </Popover>
        </div>

        <div className="flex flex-col">
          <label className="text-sm font-medium mb-2">End Date</label>
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant={"outline"}
                className={cn(
                  "w-[240px] justify-start text-left font-normal",
                  !endDate && "text-muted-foreground"
                )}
              >
                <CalendarIcon className="mr-2 h-4 w-4" />
                {endDate ? format(endDate, "PPP") : <span>Pick a date</span>}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="single"
                selected={endDate}
                onSelect={(date) => date && setEndDate(date)}
                initialFocus
              />
            </PopoverContent>
          </Popover>
        </div>

        <Button onClick={handleSubmit} disabled={isSubmitting}>
          {isSubmitting ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Loading...
            </>
          ) : (
            "Submit"
          )}
        </Button>
      </div>

      {/* Fuel Type Filter Checkboxes */}
      <div className="mb-6">
        <label className="text-sm font-medium mb-3 block">
          Filter by Fuel Type:
        </label>
        <div className="flex flex-wrap gap-4">
          {Object.entries(fuelTypeFilters).map(([fuelType, isChecked]) => (
            <div key={fuelType} className="flex items-center space-x-2">
              <Checkbox
                id={fuelType}
                checked={isChecked}
                onCheckedChange={(checked) =>
                  handleFuelTypeFilterChange(fuelType, checked as boolean)
                }
              />
              <label
                htmlFor={fuelType}
                className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
              >
                {fuelType}
              </label>
            </div>
          ))}
        </div>
      </div>

      {/* Show loading indicator when submitting */}
      {isSubmitting && (
        <div className="mb-4 flex items-center gap-2 text-blue-600">
          <Loader2 className="h-4 w-4 animate-spin" />
          <p>Fetching data...</p>
        </div>
      )}

      {/* Show error message when submitting */}
      {error && isSubmitting && (
        <div className="mb-4 text-red-500">
          <p>Error: {error}</p>
        </div>
      )}

      <div className="rounded-md border">
        <Table>
          <TableCaption>A list of fuel data records.</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead>
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="rv-column"
                    checked={columnVisibility.rv}
                    onCheckedChange={(checked) =>
                      handleColumnVisibilityChange("rv", checked as boolean)
                    }
                  />
                  <Button
                    variant="ghost"
                    onClick={() => handleSort("rv")}
                    className="h-auto p-0 font-medium hover:bg-transparent"
                  >
                    RV
                    {getSortIcon("rv")}
                  </Button>
                </div>
              </TableHead>
              <TableHead>
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="av-column"
                    checked={columnVisibility.av}
                    onCheckedChange={(checked) =>
                      handleColumnVisibilityChange("av", checked as boolean)
                    }
                  />
                  <Button
                    variant="ghost"
                    onClick={() => handleSort("av")}
                    className="h-auto p-0 font-medium hover:bg-transparent"
                  >
                    AV
                    {getSortIcon("av")}
                  </Button>
                </div>
              </TableHead>
              <TableHead>
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="fueltype-column"
                    checked={columnVisibility.fueltype}
                    onCheckedChange={(checked) =>
                      handleColumnVisibilityChange(
                        "fueltype",
                        checked as boolean
                      )
                    }
                  />
                  <Button
                    variant="ghost"
                    onClick={() => handleSort("fueltype")}
                    className="h-auto p-0 font-medium hover:bg-transparent"
                  >
                    Fuel Type
                    {getSortIcon("fueltype")}
                  </Button>
                </div>
              </TableHead>
              <TableHead>
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="gps_time-column"
                    checked={columnVisibility.gps_time}
                    onCheckedChange={(checked) =>
                      handleColumnVisibilityChange(
                        "gps_time",
                        checked as boolean
                      )
                    }
                  />
                  <Button
                    variant="ghost"
                    onClick={() => handleSort("gps_time")}
                    className="h-auto p-0 font-medium hover:bg-transparent"
                  >
                    GPS Time
                    {getSortIcon("gps_time")}
                  </Button>
                </div>
              </TableHead>
              <TableHead>
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="rec_time-column"
                    checked={columnVisibility.rec_time}
                    onCheckedChange={(checked) =>
                      handleColumnVisibilityChange(
                        "rec_time",
                        checked as boolean
                      )
                    }
                  />
                  <Button
                    variant="ghost"
                    onClick={() => handleSort("rec_time")}
                    className="h-auto p-0 font-medium hover:bg-transparent"
                  >
                    Rec Time
                    {getSortIcon("rec_time")}
                  </Button>
                </div>
              </TableHead>
              <TableHead>
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="filling-column"
                    checked={columnVisibility.filling}
                    onCheckedChange={(checked) =>
                      handleColumnVisibilityChange(
                        "filling",
                        checked as boolean
                      )
                    }
                  />
                  <Button
                    variant="ghost"
                    onClick={() => handleSort("filling")}
                    className="h-auto p-0 font-medium hover:bg-transparent"
                  >
                    Filling
                    {getSortIcon("filling")}
                  </Button>
                </div>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sortedData.map((item) => (
              <TableRow key={item.id}>
                <TableCell
                  className={
                    columnVisibility.rv ? "" : "opacity-0 pointer-events-none"
                  }
                >
                  {columnVisibility.rv ? item.rv : ""}
                </TableCell>
                <TableCell
                  className={
                    columnVisibility.av ? "" : "opacity-0 pointer-events-none"
                  }
                >
                  {columnVisibility.av ? item.av : ""}
                </TableCell>
                <TableCell
                  className={
                    columnVisibility.fueltype
                      ? ""
                      : "opacity-0 pointer-events-none"
                  }
                >
                  {columnVisibility.fueltype ? item.fueltype : ""}
                </TableCell>
                <TableCell
                  className={
                    columnVisibility.gps_time
                      ? ""
                      : "opacity-0 pointer-events-none"
                  }
                >
                  {columnVisibility.gps_time
                    ? formatDateTime(item.gps_time)
                    : ""}
                </TableCell>
                <TableCell
                  className={
                    columnVisibility.rec_time
                      ? ""
                      : "opacity-0 pointer-events-none"
                  }
                >
                  {columnVisibility.rec_time
                    ? formatDateTime(item.rec_time)
                    : ""}
                </TableCell>
                <TableCell
                  className={
                    columnVisibility.filling
                      ? ""
                      : "opacity-0 pointer-events-none"
                  }
                >
                  {columnVisibility.filling ? item.filling : ""}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {sortedData.length === 0 && !loading && !isSubmitting && (
        <p className="text-gray-500 text-center mt-4">No data available</p>
      )}
    </div>
  );
}
