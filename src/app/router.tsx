import { createBrowserRouter, Navigate } from 'react-router-dom'
import { AppLayout } from '../components/layout/AppLayout'
import { OverviewPage } from '../features/dashboard/OverviewPage'
export const router = createBrowserRouter([{path:'/',element:<AppLayout/>,children:[{index:true,element:<OverviewPage/>},{path:'*',element:<Navigate to='/' replace/>}]}])